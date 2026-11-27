"""A polite HTTP client: identifies itself, obeys robots.txt, waits between requests, retries gently,
caches raw responses on disk, and refuses to contact sites whose terms forbid scripts."""

from __future__ import annotations

import datetime as dt
import hashlib
import os
import re
import time
import urllib.robotparser
from pathlib import Path
from urllib.parse import urlparse

import httpx

from ugnay import __version__, config, paths

NEVER_FETCH_HOSTS = ("nowserving.ph", "seriousmd.com")


class BlockedError(RuntimeError):
    """Raised when a request is not allowed (robots.txt, a never-fetch site, or a terms gate)."""


def load_dotenv() -> None:
    env = paths.ROOT / ".env"
    if not env.exists():
        return
    for line in env.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip())


def user_agent() -> str:
    load_dotenv()
    contact = os.environ.get("UGNAY_CONTACT_EMAIL") or "contact not set"
    return f"UgnayPrototype/{__version__} (research prototype; contact: {contact})"


def never_fetch(url: str) -> bool:
    host = (urlparse(url).hostname or "").lower()
    if any(host == h or host.endswith("." + h) for h in NEVER_FETCH_HOSTS):
        return True
    for s in config.sources().values():
        if s.get("neverFetch") and s.get("url"):
            sh = (urlparse(s["url"]).hostname or "").lower()
            if sh and (host == sh or host.endswith("." + sh)):
                return True
    return False


class PoliteClient:
    def __init__(self, delay: float = 1.0, timeout: float = 40.0, max_retries: int = 3) -> None:
        self.delay = delay
        self.max_retries = max_retries
        self.client = httpx.Client(timeout=timeout, follow_redirects=True, headers={"User-Agent": user_agent()})
        self._last: dict[str, float] = {}
        self._robots: dict[str, urllib.robotparser.RobotFileParser | None] = {}
        self.robots_log: dict[str, str] = {}
        self.requests = 0

    def close(self) -> None:
        self.client.close()

    def __enter__(self) -> "PoliteClient":
        return self

    def __exit__(self, *exc) -> None:
        self.close()

    # ------------------------------------------------------------------ robots
    def _robot_parser(self, url: str) -> urllib.robotparser.RobotFileParser | None:
        u = urlparse(url)
        base = f"{u.scheme}://{u.netloc}"
        if base in self._robots:
            return self._robots[base]
        rp = urllib.robotparser.RobotFileParser()
        try:
            self._wait(u.netloc)
            r = self.client.get(base + "/robots.txt")
            self.requests += 1
            if r.status_code >= 400:
                rp = None  # no robots.txt: everything allowed
                self.robots_log[base] = f"no robots.txt (HTTP {r.status_code}); allowed"
            else:
                rp.parse(r.text.splitlines())
                self.robots_log[base] = f"robots.txt read on {dt.date.today().isoformat()}"
        except httpx.HTTPError as e:
            rp = None
            self.robots_log[base] = f"robots.txt unreachable ({type(e).__name__}); allowed"
        self._robots[base] = rp
        return rp

    def allowed(self, url: str) -> bool:
        rp = self._robot_parser(url)
        return True if rp is None else rp.can_fetch(user_agent(), url)

    # ------------------------------------------------------------------ fetching
    def _wait(self, host: str) -> None:
        last = self._last.get(host)
        if last is not None:
            gap = time.monotonic() - last
            if gap < self.delay:
                time.sleep(self.delay - gap)
        self._last[host] = time.monotonic()

    def get(self, url: str) -> httpx.Response:
        if never_fetch(url):
            raise BlockedError(f"Refusing to fetch {url}: this site's terms forbid scripts.")
        if not self.allowed(url):
            raise BlockedError(f"robots.txt disallows {url}")
        host = urlparse(url).netloc
        attempt = 0
        while True:
            self._wait(host)
            try:
                r = self.client.get(url)
                self.requests += 1
            except httpx.HTTPError:
                if attempt >= self.max_retries:
                    raise
                attempt += 1
                time.sleep(2 ** attempt)
                continue
            if r.status_code == 429 or r.status_code >= 500:
                if attempt >= self.max_retries:
                    r.raise_for_status()
                attempt += 1
                retry_after = r.headers.get("Retry-After")
                time.sleep(float(retry_after) if retry_after and retry_after.isdigit() else 2 ** (attempt + 1))
                continue
            if r.status_code == 403 and ("blocked" in r.text.lower()[:2000] or "captcha" in r.text.lower()[:5000]):
                raise BlockedError(f"{url} answered with bot protection (HTTP 403). Not working around it.")
            r.raise_for_status()
            return r


class RawStore:
    """Raw responses for one source, under data/raw/<source>/<YYYY-MM-DD>/."""

    def __init__(self, source: str, day: str | None = None, offline: bool = False, root: Path | None = None) -> None:
        self.source = source
        self.base = (root or paths.RAW) / source
        if offline:
            days = sorted(p.name for p in self.base.glob("????-??-??") if p.is_dir()) if self.base.exists() else []
            if not days:
                raise FileNotFoundError(f"No raw data for {source}; run `ugnay collect --source {source}` first.")
            day = days[-1]
        self.day = day or dt.date.today().isoformat()
        self.dir = self.base / self.day
        self.offline = offline

    def path(self, name: str) -> Path:
        safe = re.sub(r"[^A-Za-z0-9._-]+", "_", name)[:150]
        return self.dir / safe

    def fetch(self, client: PoliteClient | None, url: str, name: str, refresh: bool = False) -> tuple[str, Path]:
        p = self.path(name)
        if p.exists() and not refresh:
            return p.read_text(encoding="utf-8"), p
        if self.offline or client is None:
            raise FileNotFoundError(f"{p} is not cached and the run is offline.")
        r = client.get(url)
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(r.text, encoding="utf-8", newline="\n")
        return r.text, p


def content_hash(text: str) -> str:
    return hashlib.sha1(text.encode("utf-8")).hexdigest()[:16]

"""Shared pieces for source adapters.

An adapter turns one source into "source records": one record per listing, holding a *draft* with the raw
values the source shows (names, phones, address text, its own category terms). Normalization, matching and
field resolution happen later in `ugnay build`, so a vocabulary change never requires collecting again.
"""

from __future__ import annotations

import datetime as dt
import html
import json
import re
from dataclasses import asdict, dataclass, field
from typing import Any, Iterator

from bs4 import BeautifulSoup

from ugnay import config, paths
from ugnay.http import BlockedError, PoliteClient, RawStore, content_hash


@dataclass
class SourceRecord:
    key: str  # "<sourceId>:<externalId>"
    sourceId: str
    externalId: str
    entityType: str  # provider | organization | resource
    url: str | None
    fetchedAt: str
    sourceModified: str | None
    contentHash: str
    rawPaths: list[str]
    draft: dict[str, Any] = field(default_factory=dict)


@dataclass
class CollectStats:
    source: str
    discovered: int = 0
    fetched: int = 0
    parsed: int = 0
    failed: int = 0
    skipped: str | None = None
    errors: list[str] = field(default_factory=list)
    robots: dict[str, str] = field(default_factory=dict)
    finishedAt: str | None = None


class Adapter:
    id: str = ""

    def __init__(self, client: PoliteClient | None, limit: int | None = None, offline: bool = False,
                 refresh: bool = False, raw_root=None) -> None:
        self.client = client
        self.limit = limit
        self.offline = offline
        self.refresh = refresh
        self.raw_root = raw_root
        self.store = RawStore(self.id, offline=offline, root=raw_root)
        self.stats = CollectStats(self.id)

    # Subclasses implement collect().
    def collect(self) -> Iterator[SourceRecord]:
        raise NotImplementedError

    def fetch(self, url: str, name: str) -> tuple[str, str]:
        text, p = self.store.fetch(self.client, url, name, refresh=self.refresh)
        self.stats.fetched += 1
        try:
            rel = str(p.relative_to(paths.ROOT))
        except ValueError:
            rel = str(p)
        return text, rel.replace("\\", "/")

    def record(self, external_id: str, entity_type: str, url: str | None, raw: str, raw_paths: list[str],
               draft: dict, source_modified: str | None = None) -> SourceRecord:
        self.stats.parsed += 1
        return SourceRecord(
            key=f"{self.id}:{external_id}",
            sourceId=self.id,
            externalId=str(external_id),
            entityType=entity_type,
            url=url,
            fetchedAt=now_iso(),
            sourceModified=source_modified,
            contentHash=content_hash(raw),
            rawPaths=raw_paths,
            draft=draft,
        )

    def fail(self, what: str, err: Exception) -> None:
        self.stats.failed += 1
        if len(self.stats.errors) < 25:
            self.stats.errors.append(f"{what}: {type(err).__name__}: {err}"[:300])


def now_iso() -> str:
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat()


def check_gates(source_id: str) -> str | None:
    """Return a reason the source must not run, or None."""
    s = config.sources().get(source_id)
    if not s:
        return f"unknown source {source_id}"
    if s.get("neverFetch"):
        return "never fetched by code (its terms forbid scripts)"
    if s.get("requiresTermsReview") and not s.get("termsReviewed"):
        return "disabled until a person reviews its terms of use (set termsReviewed: true in config/sources.yaml)"
    if not s.get("enabled", True):
        return "disabled in config/sources.yaml"
    return None


# ----------------------------------------------------------------------------- parsing helpers
def text_of(fragment: str | None) -> str:
    if not fragment:
        return ""
    soup = BeautifulSoup(fragment, "lxml")
    for br in soup.find_all("br"):
        br.replace_with("\n")
    return html.unescape(soup.get_text("\n")).strip()


def jsonld_blocks(page: str) -> list[Any]:
    out = []
    for m in re.finditer(r'<script[^>]+type="application/ld\+json"[^>]*>(.*?)</script>', page, flags=re.S | re.I):
        try:
            out.append(json.loads(m.group(1)))
        except json.JSONDecodeError:
            continue
    return out


def jsonld_find(page: str, type_name: str) -> list[dict]:
    """All JSON-LD objects of a given @type, searching nested @graph and lists."""
    found: list[dict] = []

    def walk(node: Any) -> None:
        if isinstance(node, list):
            for n in node:
                walk(n)
        elif isinstance(node, dict):
            t = node.get("@type")
            if t == type_name or (isinstance(t, list) and type_name in t):
                found.append(node)
            for v in node.values():
                if isinstance(v, (list, dict)):
                    walk(v)

    for block in jsonld_blocks(page):
        walk(block)
    return found


def split_lines(value: str | None) -> list[str]:
    if not value:
        return []
    return [x.strip() for x in re.split(r"[\r\n]+", str(value)) if x.strip()]


def wp_terms(class_list: list[str], prefix: str) -> dict[str, list[str]]:
    """Group WordPress class_list entries such as 'listings_dct_services-consultation' by taxonomy group."""
    groups: dict[str, list[str]] = {}
    for c in class_list:
        if not c.startswith(prefix):
            continue
        rest = c[len(prefix):]
        group, _, term = rest.partition("-")
        if term:
            groups.setdefault(group, []).append(term)
    return groups


def write_records(source_id: str, records: list[SourceRecord], out_dir=None) -> str:
    out = out_dir or (paths.PROCESSED / "source_records")
    out.mkdir(parents=True, exist_ok=True)
    p = out / f"{source_id}.jsonl"
    with open(p, "w", encoding="utf-8", newline="\n") as f:
        for r in records:
            f.write(json.dumps(asdict(r), ensure_ascii=False) + "\n")
    return str(p)


def read_records(source_id: str) -> list[dict]:
    p = paths.PROCESSED / "source_records" / f"{source_id}.jsonl"
    if not p.exists():
        return []
    with open(p, encoding="utf-8") as f:
        return [json.loads(line) for line in f if line.strip()]


__all__ = [
    "Adapter", "BlockedError", "CollectStats", "SourceRecord", "check_gates", "jsonld_find", "now_iso",
    "read_records", "split_lines", "text_of", "wp_terms", "write_records",
]

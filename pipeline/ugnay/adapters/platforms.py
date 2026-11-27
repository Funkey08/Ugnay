"""Commercial platforms that list languages per provider: TherapyRoute and Saya.

Both ship DISABLED. They refuse to run until a person who has read the site's terms of use sets
`termsReviewed: true` (and `enabled: true`) for them in config/sources.yaml."""

from __future__ import annotations

import html
import re

from ugnay import config
from ugnay.adapters.base import Adapter, BlockedError, jsonld_find, text_of


def _require_terms(source_id: str) -> None:
    s = config.sources()[source_id]
    if not (s.get("termsReviewed") and s.get("enabled")):
        raise BlockedError(f"{source_id} is disabled until its terms of use are reviewed (config/sources.yaml).")


def _slug_from_url(url: str) -> str:
    return url.rstrip("/").rsplit("/", 1)[-1]


class Saya(Adapter):
    id = "saya"
    URL = "https://talksaya.com/online-psychologist-philippines"

    def collect(self):
        _require_terms(self.id)
        page, raw_path = self.fetch(self.URL, "psychologists.html")
        for person in parse_saya(page):
            self.stats.discovered += 1
            yield self.record(_slug_from_url(person["url"]), "provider", person["url"], page, [raw_path], person["draft"])


def parse_saya(page: str) -> list[dict]:
    out = []
    for lst in jsonld_find(page, "ItemList"):
        for el in lst.get("itemListElement", []):
            p = el.get("item") if isinstance(el, dict) else None
            if not isinstance(p, dict) or p.get("@type") != "Person" or not p.get("name"):
                continue
            out.append({
                "url": p.get("url") or "",
                "draft": {
                    "name": html.unescape(p["name"]),
                    "profession": "psychologist",
                    "languages": [{"label": lang, "evidence": "stated_by_source"} for lang in p.get("knowsLanguage", [])],
                    "specialtiesText": list(p.get("knowsAbout", [])),
                    "formats": ["video"],
                    "onlineOnly": True,
                    "links": [p.get("url")] if p.get("url") else [],
                    "addresses": [],
                    "country": "PH",
                    "licenses": [{"jurisdiction": "PH", "type": "Registered Psychologist (RPsy)", "number": None,
                                  "status": None, "verifiedAt": None, "sourceId": None}],
                    "derivedFrom": "listing",
                },
            })
    return out


class TherapyRoute(Adapter):
    id = "therapyroute"
    URL = "https://www.therapyroute.com/therapists/philippines"

    def collect(self):
        _require_terms(self.id)
        seen: set[str] = set()
        for n in range(1, 6):
            url = self.URL if n == 1 else f"{self.URL}?page={n}"
            page, raw_path = self.fetch(url, f"page_{n}.html")
            people = parse_therapyroute(page)
            new = [p for p in people if p["url"] not in seen]
            if not new:
                break
            for person in new:
                seen.add(person["url"])
                self.stats.discovered += 1
                yield self.record(_slug_from_url(person["url"]), "provider", person["url"], page, [raw_path], person["draft"])


def parse_therapyroute(page: str) -> list[dict]:
    plain = re.sub(r"\s+", " ", text_of(page))
    out = []
    for lst in jsonld_find(page, "ItemList"):
        for el in lst.get("itemListElement", []):
            p = el.get("item") if isinstance(el, dict) else None
            if not isinstance(p, dict) or not p.get("name"):
                continue
            name = html.unescape(p["name"])
            langs: list[str] = []
            i = plain.find(name)
            if i >= 0:
                window = plain[i:i + 600]
                for seg in re.split(r"\s[\u2013-]\s", window):
                    words = [w.strip() for w in seg.split(",")]
                    if words and all(re.fullmatch(r"[A-Z][a-z]+(?: Sign Language)?", w) for w in words) and \
                            any(w.lower() in config.language_aliases() for w in words):
                        langs = words
                        break
            addr = p.get("address") or {}
            job = (p.get("jobTitle") or "").lower()
            out.append({
                "url": p.get("url") or "",
                "draft": {
                    "name": name,
                    "profession": "psychologist" if "psycholog" in job else "psychotherapist",
                    "languages": [{"label": lang, "evidence": "stated_by_source"} for lang in langs],
                    "links": [p.get("url")] if p.get("url") else [],
                    "addresses": [{"texts": [addr.get("addressLocality", "")], "street": None}] if addr.get("addressLocality") else [],
                    "country": "PH",
                    "derivedFrom": "listing",
                },
            })
    return out

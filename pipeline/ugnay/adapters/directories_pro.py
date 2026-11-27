"""Shared parsing for WordPress sites that use the Directories Pro plugin (MentalHealthPH, Break Your Stigma).

Their REST API lists every listing with its taxonomy terms in `class_list`, and each listing page carries a
schema.org LocalBusiness JSON-LD block with phones, emails, links and a postal address.
"""

from __future__ import annotations

import html
import json
import re
from typing import Iterator

import httpx

from ugnay.adapters.base import Adapter, jsonld_find, split_lines, text_of

TERM_RE = re.compile(r"^[a-z_]*?(dir_cat|dir_tag|dct_[a-z]+|loc_loc)-(.+)$")


def group_terms(class_list: list[str]) -> dict[str, list[str]]:
    groups: dict[str, list[str]] = {}
    for c in class_list:
        m = TERM_RE.match(c)
        if m:
            groups.setdefault(m.group(1), []).append(m.group(2))
    return groups


def parse_local_business(page: str) -> dict:
    """Extract the LocalBusiness JSON-LD block into draft fields."""
    blocks = jsonld_find(page, "LocalBusiness")
    if not blocks:
        return {}
    b = blocks[0]
    addr = b.get("address") or {}
    if isinstance(addr, list):
        addr = addr[0] if addr else {}
    same_as = b.get("sameAs") or []
    if isinstance(same_as, str):
        same_as = split_lines(same_as)
    street = (addr.get("streetAddress") or "").strip() or None
    texts = [street, (addr.get("addressLocality") or "").strip() or None, (addr.get("addressRegion") or "").strip() or None]
    geo = b.get("geo") or {}
    lat, lng = geo.get("latitude"), geo.get("longitude")
    draft = {
        "name": html.unescape(b.get("name") or "").strip(),
        "description": text_of(b.get("description") or "") or None,
        "phones": split_lines(b.get("telephone")),
        "emails": split_lines(b.get("email")),
        "links": [u for u in [b.get("url")] + list(same_as) if u],
        "addresses": [],
    }
    if any(texts):
        draft["addresses"].append({
            "texts": [t for t in texts if t],
            "street": street,
            "postalCode": (addr.get("postalCode") or "").strip() or None,
            "geo": {"lat": float(lat), "lng": float(lng)} if lat and lng and (float(lat), float(lng)) != (0.0, 0.0) else None,
        })
    return draft


class DirectoriesProAdapter(Adapter):
    """Base for Directories Pro sites. Subclasses set API, TYPES and implement draft_from()."""

    API = ""
    TYPES: list[str] = []

    def list_items(self, post_type: str) -> Iterator[dict]:
        page = 1
        while True:
            url = f"{self.API}{post_type}?per_page=100&page={page}&_fields=id,slug,link,title,modified,class_list"
            try:
                text, _ = self.fetch(url, f"api_{post_type}_p{page}.json")
            except httpx.HTTPStatusError as e:
                if e.response.status_code == 400:  # past the last page
                    break
                raise
            items = json.loads(text)
            if not isinstance(items, list) or not items:
                break
            yield from items
            if len(items) < 100:
                break
            page += 1

    def collect(self):
        count = 0
        for post_type in self.TYPES:
            for item in self.list_items(post_type):
                self.stats.discovered += 1
                if self.limit is not None and count >= self.limit:
                    continue
                count += 1
                try:
                    page, raw_path = self.fetch(item["link"], f"listing_{item['id']}.html")
                    rec = self.draft_from(item, page, raw_path)
                    if rec is not None:
                        yield rec
                except Exception as e:  # keep going; failures are counted in the report
                    self.fail(item.get("link", str(item.get("id"))), e)

    def draft_from(self, item: dict, page: str, raw_path: str):
        raise NotImplementedError


def mhpss_level(terms: list[str]) -> int | None:
    for t in terms:
        m = re.match(r"level-(\d)", t)
        if m:
            return int(m.group(1))
    return None

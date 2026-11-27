"""Philippine Psychiatric Association directory: about 470 psychiatrists.

Roster from the WordPress REST API (Directorist plugin). The listing content holds clinic and hospital
affiliations; the profile page adds the address and phone from the "Contact Details" card."""

from __future__ import annotations

import html
import json
import re

import httpx
from bs4 import BeautifulSoup

from ugnay.adapters.base import Adapter, SourceRecord

API = "https://philippinepsychiatricassociation.org/wp-json/wp/v2/"
PHONE_LINE = re.compile(r"(?:\+?\d[\d\s().-]{6,}\d)")
NOT_A_NAME = re.compile(r"@|^(https?://|www\.)|^[\d\s()+./-]{7,}$", re.I)


def _is_phone_like(ln: str) -> bool:
    return bool(re.fullmatch(r"[\d\s()+./-]{7,}", ln))


def _is_phone_line(ln: str) -> bool:
    digits = re.sub(r"\D", "", ln)
    return bool(PHONE_LINE.search(ln)) and len(digits) >= 7 and len(digits) >= 0.5 * len(re.sub(r"\s", "", ln)) and "@" not in ln


def _lines(el) -> list[str]:
    """Lines of a block element, split on <br>. An empty string marks a blank line (a <br><br> gap)."""
    inner = el.decode_contents()
    out = []
    for seg in re.split(r"<br\s*/?>", inner, flags=re.I):
        txt = html.unescape(BeautifulSoup(seg, "lxml").get_text(" "))
        out.append(re.sub(r"\s+", " ", txt).strip(" ;,"))
    return out


def parse_affiliations(content_html: str) -> list[dict]:
    """Parse 'CLINIC AFFILIATIONS' / 'HOSPITAL AFFILIATIONS' sections into affiliation drafts."""
    soup = BeautifulSoup(content_html or "", "lxml")
    out: list[dict] = []
    role: str | None = None
    for el in soup.find_all(["p", "h1", "h2", "h3", "h4", "h5", "h6", "li", "div"]):
        if el.find(["p", "li", "div"]):
            continue  # only leaf blocks
        lines = _lines(el)
        text = " ".join(x for x in lines if x)
        if not text:
            continue
        upper = text.upper()
        if "AFFILIATION" in upper and len(text) < 60:
            role = "hospital" if "HOSPITAL" in upper else "clinic"
            continue
        if role is None:
            continue
        blocks: list[list[str]] = [[]]
        for ln in lines:
            if ln:
                blocks[-1].append(ln)
            elif blocks[-1]:
                blocks.append([])
        for block in blocks:
            # Lines that are only a phone, email or link are not clinic names. A phone line before any name
            # belongs to the previous affiliation; emails and links (often booking pages) are dropped here.
            while block and NOT_A_NAME.search(block[0]):
                ln = block.pop(0)
                if out and _is_phone_line(ln):
                    out[-1]["phones"].append(ln)
            if not block:
                continue
            name = block[0]
            phones, addr = [], []
            for ln in block[1:]:
                if _is_phone_line(ln):
                    phones.append(ln)
                elif not NOT_A_NAME.search(ln) or _is_phone_like(ln):
                    addr.append(ln)
            # "Name; Other Hospital" on one line means two affiliations.
            names = [n.strip() for n in name.split(";") if n.strip()] if role == "hospital" else [name]
            for i, nm in enumerate(names):
                out.append({"name": nm, "role": role, "addressText": "; ".join(addr) if (i == 0 and addr) else None,
                            "phones": phones if i == 0 else []})
    return out


def parse_contact_card(page: str) -> dict:
    soup = BeautifulSoup(page, "lxml")
    out: dict[str, list[str]] = {}
    for info in soup.select("div.directorist-single-info"):
        classes = " ".join(info.get("class", []))
        m = re.search(r"directorist-single-info-(address|phone|phone2|email|web|website|fax|zip)", classes)
        if not m:
            continue
        value = info.select_one(".directorist-single-info__value")
        if not value:
            continue
        link = value.find("a")
        text = (link.get("href") if (link and m.group(1) in ("web", "website")) else value.get_text(" ")).strip()
        text = html.unescape(re.sub(r"\s+", " ", text))
        if text.startswith("tel:"):
            text = text[4:]
        if text.startswith("mailto:"):
            text = text[7:]
        out.setdefault(m.group(1), []).append(text)
    return out


class PPA(Adapter):
    id = "ppa"

    def _terms(self, taxonomy: str) -> dict[int, str]:
        out: dict[int, str] = {}
        page = 1
        while True:
            url = f"{API}{taxonomy}?per_page=100&page={page}&_fields=id,name"
            try:
                text, _ = self.fetch(url, f"api_{taxonomy}_p{page}.json")
            except httpx.HTTPStatusError as e:
                if e.response.status_code == 400:
                    break
                raise
            items = json.loads(text)
            if not items:
                break
            for it in items:
                out[int(it["id"])] = html.unescape(it["name"])
            if len(items) < 100:
                break
            page += 1
        return out

    def collect(self):
        locations = self._terms("at_biz_dir-location")
        tags = self._terms("at_biz_dir-tags")
        categories = self._terms("at_biz_dir-category")
        fields = "id,slug,link,title,modified,content,at_biz_dir-location,at_biz_dir-tags,at_biz_dir-category"
        page, count = 1, 0
        while True:
            url = f"{API}at_biz_dir?per_page=100&page={page}&_fields={fields}"
            try:
                text, list_path = self.fetch(url, f"api_at_biz_dir_p{page}.json")
            except httpx.HTTPStatusError as e:
                if e.response.status_code == 400:
                    break
                raise
            items = json.loads(text)
            if not items:
                break
            for item in items:
                self.stats.discovered += 1
                if self.limit is not None and count >= self.limit:
                    continue
                count += 1
                try:
                    yield self._record(item, list_path, locations, tags, categories)
                except Exception as e:
                    self.fail(item.get("link", str(item.get("id"))), e)
            if len(items) < 100:
                break
            page += 1

    def _record(self, item: dict, list_path: str, locations: dict, tags: dict, categories: dict) -> SourceRecord:
        name = html.unescape(item["title"]["rendered"]).strip()
        content = item.get("content", {}).get("rendered", "")
        affiliations = parse_affiliations(content)
        raw_paths = [list_path]
        card: dict[str, list[str]] = {}
        page = ""
        if item.get("link"):
            page, p = self.fetch(item["link"], f"profile_{item['id']}.html")
            raw_paths.append(p)
            card = parse_contact_card(page)
        tiers = [categories.get(int(c), str(c)) for c in item.get("at_biz_dir-category", [])]
        loc_names = [locations.get(int(c), "") for c in item.get("at_biz_dir-location", [])]
        tag_names = [tags.get(int(c), "") for c in item.get("at_biz_dir-tags", [])]
        addresses = []
        for a in card.get("address", []):
            addresses.append({"texts": [a] + loc_names, "street": a, "label": None})
        for aff in affiliations:
            if aff.get("addressText"):
                addresses.append({"texts": [aff["addressText"]] + loc_names, "street": aff["addressText"], "label": aff["name"]})
        if not addresses and loc_names:
            addresses.append({"texts": [n for n in loc_names if n], "street": None, "label": None})
        phones = card.get("phone", []) + card.get("phone2", [])
        for aff in affiliations:
            phones += aff.get("phones", [])
        draft = {
            "name": name,
            "profession": "psychiatrist",
            "membership": [{"body": "Philippine Psychiatric Association", "tier": t, "since": None} for t in tiers if t],
            "terms": {"tags": [t for t in tag_names if t]},
            "phones": phones,
            "emails": card.get("email", []),
            "links": card.get("web", []) + card.get("website", []),
            "addresses": addresses,
            "affiliations": affiliations,
            "licenses": [{"jurisdiction": "PH", "type": "Physician (psychiatrist)", "number": None, "status": None,
                          "verifiedAt": None, "sourceId": None}],
            "byAppointmentOnly": True if "appointment" in content.lower() else None,
            "derivedFrom": "listing",
        }
        return self.record(item["id"], "provider", item.get("link"), content + page, raw_paths, draft,
                           source_modified=item.get("modified"))

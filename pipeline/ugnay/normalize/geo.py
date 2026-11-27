"""Turns free-text Philippine (and some US) addresses into nested, coded locations.

Levels: country > admin1 (PH region or US state) > admin2 (PH province, "Metro Manila" for NCR, or US county)
> locality (city or municipality) > sublocality (Manila sub-municipality or a well-known area).
"""

from __future__ import annotations

import functools
import re
from dataclasses import dataclass
from typing import Any

from ugnay import config
from ugnay.reference import norm_place

NCR = "130000000"
STREET_WORDS = {"avenue", "ave", "av", "street", "st", "road", "rd", "boulevard", "blvd", "highway", "hwy", "drive",
                "extension", "ext", "lane", "ln", "corner", "cor", "bridge", "circle", "rotonda"}


@dataclass
class Mention:
    start: int
    end: int
    phrase: str
    entries: list[tuple[str, Any]]  # (level, payload)


class Gazetteer:
    def __init__(self) -> None:
        ph = config.psgc()
        self.regions = {r["code"]: r for r in ph["regions"]}
        self.provinces = {p["code"]: p for p in ph["provinces"]}
        self.cities = {c["code"]: c for c in ph["cities"]}
        self.subs = {s["code"]: s for s in ph["subMunicipalities"]}
        self.region_by_name = {norm_place(r["name"]): r["code"] for r in ph["regions"]}
        self.province_by_name = {norm_place(p["name"]): p["code"] for p in ph["provinces"]}
        self.index: dict[str, list[tuple[str, Any]]] = {}
        for r in ph["regions"]:
            for a in r["aliases"]:
                self._add(a, "region", r["code"])
        for p in ph["provinces"]:
            for a in p["aliases"]:
                self._add(a, "province", p["code"])
        for c in ph["cities"]:
            for a in c["aliases"]:
                self._add(a, "city", c["code"])
        for s in ph["subMunicipalities"]:
            for a in s["aliases"]:
                self._add(a, "sub", s["code"])
        aliases = config.area_aliases()
        for item in aliases.get("philippines", []):
            payload = self._resolve_area(item)
            for n in item["names"]:
                self._add(norm_place(n), "area", payload)
        for item in aliases.get("abroad", []):
            for n in item["names"]:
                self._add(norm_place(n), "abroad", item)
        self.max_words = max(len(k.split()) for k in self.index)
        us = config.us_geo()
        self.us_states = {s["usps"]: s for s in us["states"]}
        self.us_counties = {(c["state"], norm_place(c["name"])): c for c in us["counties"]}

    def _add(self, alias: str, level: str, payload: Any) -> None:
        if not alias:
            return
        lst = self.index.setdefault(alias, [])
        if (level, payload) not in lst:
            lst.append((level, payload))

    def city_by_name(self, name: str, province: str | None = None) -> str:
        key = norm_place(name)
        cands = [code for lvl, code in self.index.get(key, []) if lvl == "city"]
        if province:
            pcode = self.province_by_name.get(norm_place(province))
            cands = [c for c in cands if self.cities[c]["province"] == pcode] or cands
        if len(cands) != 1:
            raise KeyError(f"City name {name!r} is ambiguous or unknown: {cands}")
        return cands[0]  # type: ignore[return-value]

    def _resolve_area(self, item: dict) -> dict:
        out: dict = {}
        if "city" in item:
            out["city"] = self.city_by_name(item["city"], item.get("province"))
        elif "province" in item:
            out["province"] = self.province_by_name[norm_place(item["province"])]
        elif "region" in item:
            out["region"] = next(code for lvl, code in self.index[norm_place(item["region"])] if lvl == "region")
        if "sublocality" in item:
            out["sublocality"] = item["sublocality"]
        return out

    # ------------------------------------------------------------------ scanning
    def find(self, text: str) -> list[Mention]:
        toks = norm_place(text).split()
        out: list[Mention] = []
        i = 0
        while i < len(toks):
            hit = None
            for n in range(min(self.max_words, len(toks) - i), 0, -1):
                phrase = " ".join(toks[i:i + n])
                if phrase in self.index:
                    nxt = toks[i + n] if i + n < len(toks) else ""
                    if nxt in STREET_WORDS:
                        continue
                    hit = Mention(i, i + n, phrase, self.index[phrase])
                    break
            if hit:
                out.append(hit)
                i = hit.end
            else:
                i += 1
        return out

    # ------------------------------------------------------------------ resolution
    def resolve(self, *texts: str | None, label: str | None = None, street: str | None = None,
                postal_code: str | None = None, source_ids: list[str] | None = None) -> dict | None:
        mentions: list[Mention] = []
        for t in texts:
            if t:
                mentions.extend(self.find(t))
        raw = ", ".join(t for t in texts if t) or None
        if not mentions:
            return None
        regions: list[str] = []
        provinces: list[str] = []
        cities_m: list[Mention] = []
        sub_name: str | None = None
        area_city: str | None = None
        abroad: list[dict] = []
        for m in mentions:
            levels = {lvl for lvl, _ in m.entries}
            for lvl, payload in m.entries:
                if lvl == "region":
                    regions.append(payload)  # type: ignore[arg-type]
                elif lvl == "province":
                    provinces.append(payload)  # type: ignore[arg-type]
                elif lvl == "sub":
                    sub_name = self.subs[payload]["name"]  # type: ignore[index]
                    area_city = self.subs[payload]["city"]  # type: ignore[index]
                elif lvl == "area":
                    p = payload  # type: ignore[assignment]
                    if "city" in p:
                        area_city = p["city"]
                    if "province" in p:
                        provinces.append(p["province"])
                    if "region" in p:
                        regions.append(p["region"])
                    if p.get("sublocality"):
                        sub_name = p["sublocality"]
                elif lvl == "abroad":
                    abroad.append(payload)  # type: ignore[arg-type]
            # A bare name shared by a province and a city (for example "Cebu") means the province.
            if "city" in levels and "province" not in levels and "area" not in levels:
                cities_m.append(m)

        if abroad and not (regions or provinces or cities_m or area_city):
            return self._abroad(abroad, raw, label, street, source_ids)

        city = None
        for m in reversed(cities_m):
            cands = [code for lvl, code in m.entries if lvl == "city"]
            filtered = cands
            if provinces:
                filtered = [c for c in cands if self.cities[c]["province"] in provinces]
            elif regions:
                filtered = [c for c in cands if self.cities[c]["region"] in regions]
            if not filtered and len(cands) == 1:
                filtered = cands  # a unique city name beats a stray province or region mention
            if len(filtered) > 1:
                only_cities = [c for c in filtered if self.cities[c]["isCity"]]
                filtered = only_cities if len(only_cities) == 1 else filtered
            if len(filtered) == 1:
                city = filtered[0]
                break
        if city is None and area_city:
            city = area_city

        if city:
            c = self.cities[city]
            province = c["province"]
            region = c["region"]
        else:
            province = provinces[-1] if provinces else None
            region = self.provinces[province]["region"] if province else (regions[-1] if regions else None)
        if not region:
            return None
        loc = {
            "label": label,
            "country": {"code": "PH", "name": "Philippines"},
            "admin1": {"code": region, "name": self.regions[region]["display"]},
            "admin2": None,
            "locality": None,
            "sublocality": None,
            "street": street,
            "postalCode": postal_code or None,
            "geo": None,
            "rawAddress": raw,
            "sourceIds": list(source_ids or []),
        }
        if province:
            loc["admin2"] = {"code": province, "name": self.provinces[province]["name"]}
        elif region == NCR:
            loc["admin2"] = {"code": None, "name": "Metro Manila"}
        if city:
            loc["locality"] = {"code": city, "name": self.cities[city]["display"]}
            if sub_name and (area_city == city):
                loc["sublocality"] = {"code": None, "name": sub_name}
        return loc

    def _abroad(self, items: list[dict], raw, label, street, source_ids) -> dict:
        country = items[-1]["country"]
        admin1 = next((i.get("admin1") for i in items if i.get("admin1")), None)
        locality = next((i.get("locality") for i in items if i.get("locality")), None)
        names = {"US": "United States", "CA": "Canada"}
        loc = {
            "label": label, "country": {"code": country, "name": names.get(country, country)},
            "admin1": None, "admin2": None, "locality": None, "sublocality": None, "street": street,
            "postalCode": None, "geo": None, "rawAddress": raw, "sourceIds": list(source_ids or []),
        }
        if country == "US" and admin1:
            st = self.us_states[admin1]
            loc["admin1"] = {"code": admin1, "name": st["name"]}
        if locality:
            loc["locality"] = {"code": None, "name": locality}
        return loc

    def us_location(self, state: str, county: str | None = None, city: str | None = None, street: str | None = None,
                    postal_code: str | None = None, label: str | None = None, source_ids: list[str] | None = None) -> dict:
        st = self.us_states[state.upper()]
        loc = {
            "label": label, "country": {"code": "US", "name": "United States"},
            "admin1": {"code": st["usps"], "name": st["name"]}, "admin2": None,
            "locality": {"code": None, "name": city} if city else None, "sublocality": None,
            "street": street, "postalCode": postal_code, "geo": None,
            "rawAddress": ", ".join(x for x in (street, city, county, st["name"]) if x) or None,
            "sourceIds": list(source_ids or []),
        }
        if county:
            c = self.us_counties.get((st["usps"], norm_place(county)))
            loc["admin2"] = {"code": c["fips"] if c else None, "name": c["name"] if c else county}
        return loc


@functools.lru_cache(maxsize=1)
def gazetteer() -> Gazetteer:
    return Gazetteer()


def location_key(loc: dict) -> str:
    """A key for deduplicating locations of one entity."""
    parts = [loc.get("country", {}).get("code") or ""]
    for lvl in ("admin1", "admin2", "locality", "sublocality"):
        v = loc.get(lvl)
        parts.append((v.get("code") or norm_place(v.get("name", ""))) if v else "")
    street = norm_place(loc.get("street") or "")
    label = norm_place(loc.get("label") or "")
    return "|".join(parts) + "|" + re.sub(r"\s+", "", (label + street))[:60]


def specificity(loc: dict) -> int:
    return sum(1 for lvl in ("admin1", "admin2", "locality", "sublocality") if loc.get(lvl)) + (1 if loc.get("street") else 0)

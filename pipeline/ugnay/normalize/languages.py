"""Language labels and low-confidence language inference."""

from __future__ import annotations

import functools
import re

from ugnay import config
from ugnay.reference import norm_place


def label_for(code: str) -> str:
    lang = config.languages().get(code)
    return lang["en"] if lang else code


def parse_language_labels(text_or_list, evidence: str, source_id: str) -> list[dict]:
    """Turn "English, Tagalog, Bisaya" (or a list) into language entries. Unknown labels become code "und"."""
    if not text_or_list:
        return []
    items = text_or_list if isinstance(text_or_list, list) else re.split(r"[,;/|]|\band\b", str(text_or_list))
    aliases = config.language_aliases()
    out: list[dict] = []
    seen: set[str] = set()
    for raw in items:
        raw_s = str(raw).strip()
        key = raw_s.lower().strip(" .")
        if not key:
            continue
        hit = aliases.get(key) or aliases.get(norm_place(key))
        if hit:
            code = hit["code"]
            entry = {"code": code, "label": label_for(code), "evidence": evidence, "sourceIds": [source_id],
                     "codeSwitching": list(hit["mix"]), "rawLabel": raw_s}
        else:
            code = "und"
            entry = {"code": "und", "label": raw_s, "evidence": evidence, "sourceIds": [source_id],
                     "codeSwitching": [], "rawLabel": raw_s}
        dedupe = code + "|" + ",".join(entry["codeSwitching"]) + ("|" + key if code == "und" else "")
        if dedupe in seen:
            continue
        seen.add(dedupe)
        out.append(entry)
    return out


@functools.lru_cache(maxsize=1)
def _rules() -> dict:
    from ugnay.normalize.geo import gazetteer

    g = gazetteer()
    cfg = config.language_inference()
    regions = {}
    for r in cfg.get("regions", []):
        code = g.region_by_name.get(norm_place(r["region"]))
        if not code:
            raise KeyError(f"language_inference: unknown region {r['region']!r}")
        regions[code] = r
    provinces = {}
    for p in cfg.get("provinces", []):
        code = g.province_by_name.get(norm_place(p["province"]))
        if not code:
            raise KeyError(f"language_inference: unknown province {p['province']!r}")
        provinces[code] = p
    cities = {}
    for c in cfg.get("cities", []):
        cities[g.city_by_name(c["city"])] = c
    return {"default": cfg["default"], "regions": regions, "provinces": provinces, "cities": cities}


def infer_languages(locations: list[dict]) -> list[tuple[str, str]]:
    """Return (language code, rule id) suggestions for a clinician practicing at these locations."""
    rules = _rules()
    out: list[tuple[str, str]] = []
    ph = [loc for loc in locations if (loc.get("country") or {}).get("code") == "PH"]
    if not ph:
        return out

    def add(code: str, rule: str) -> None:
        if all(c != code for c, _ in out):
            out.append((code, rule))

    for code in rules["default"]["languages"]:
        add(code, rules["default"]["id"])
    for loc in ph:
        city = (loc.get("locality") or {}).get("code")
        prov = (loc.get("admin2") or {}).get("code")
        reg = (loc.get("admin1") or {}).get("code")
        if city in rules["cities"]:
            for code in rules["cities"][city]["languages"]:
                add(code, rules["cities"][city]["id"])
        if prov in rules["provinces"]:
            for code in rules["provinces"][prov]["languages"]:
                add(code, rules["provinces"][prov]["id"])
        if reg in rules["regions"]:
            for code in rules["regions"][reg]["languages"]:
                add(code, rules["regions"][reg]["id"])
    return out

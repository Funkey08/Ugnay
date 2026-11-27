"""Builds the geography reference files in data/reference/ from public sources.

- data/reference/psgc_ph.json: Philippine regions, provinces, cities and municipalities, and Manila's
  sub-municipalities, with official PSGC codes. Built from the PSGC API mirror at https://psgc.gitlab.io/api
  (psa.gov.ph blocks scripted requests).
- data/reference/us_geo.json: US states and counties with FIPS codes, from the Census Bureau's
  national_county2020.txt.

Run `ugnay reference --download` to fetch the inputs and rebuild both files.
"""

from __future__ import annotations

import datetime as dt
import json
import re
from pathlib import Path

from unidecode import unidecode

from ugnay import paths

PSGC_API = "https://psgc.gitlab.io/api"
PSGC_FILES = ["regions", "provinces", "districts", "cities-municipalities", "sub-municipalities"]
CENSUS_COUNTIES = "https://www2.census.gov/geo/docs/reference/codes2020/national_county2020.txt"

ROMAN = {"i": "1", "ii": "2", "iii": "3", "iv": "4", "v": "5", "vi": "6", "vii": "7", "viii": "8", "ix": "9",
         "x": "10", "xi": "11", "xii": "12", "xiii": "13"}

REGION_DISPLAY = {
    "130000000": "Metro Manila (NCR)",
    "140000000": "Cordillera (CAR)",
    "150000000": "Bangsamoro (BARMM)",
    "170000000": "MIMAROPA (Region IV-B)",
}
REGION_EXTRA_ALIASES = {
    "130000000": ["metro manila", "national capital region", "ncr", "manila metro"],
    "140000000": ["cordillera", "cordillera administrative region", "car"],
    "150000000": ["bangsamoro", "barmm", "armm"],
    "170000000": ["mimaropa", "region iv-b", "region 4-b", "region 4b", "ivb", "iv-b"],
    "050000000": ["bicol"],
    "040000000": ["calabarzon", "iva-calabarzon", "iva calabarzon", "calabarzon region"],
}

US_STATES = {
    "AL": "Alabama", "AK": "Alaska", "AZ": "Arizona", "AR": "Arkansas", "CA": "California", "CO": "Colorado",
    "CT": "Connecticut", "DE": "Delaware", "DC": "District of Columbia", "FL": "Florida", "GA": "Georgia",
    "HI": "Hawaii", "ID": "Idaho", "IL": "Illinois", "IN": "Indiana", "IA": "Iowa", "KS": "Kansas",
    "KY": "Kentucky", "LA": "Louisiana", "ME": "Maine", "MD": "Maryland", "MA": "Massachusetts",
    "MI": "Michigan", "MN": "Minnesota", "MS": "Mississippi", "MO": "Missouri", "MT": "Montana",
    "NE": "Nebraska", "NV": "Nevada", "NH": "New Hampshire", "NJ": "New Jersey", "NM": "New Mexico",
    "NY": "New York", "NC": "North Carolina", "ND": "North Dakota", "OH": "Ohio", "OK": "Oklahoma",
    "OR": "Oregon", "PA": "Pennsylvania", "RI": "Rhode Island", "SC": "South Carolina", "SD": "South Dakota",
    "TN": "Tennessee", "TX": "Texas", "UT": "Utah", "VT": "Vermont", "VA": "Virginia", "WA": "Washington",
    "WV": "West Virginia", "WI": "Wisconsin", "WY": "Wyoming", "PR": "Puerto Rico", "GU": "Guam",
    "VI": "U.S. Virgin Islands", "AS": "American Samoa", "MP": "Northern Mariana Islands",
}


def norm_place(s: str) -> str:
    """Normalize a place name for matching: ascii, lowercase, common abbreviations expanded, no punctuation."""
    s = unidecode(s or "").lower()
    s = re.sub(r"\bsta\.?\s", "santa ", s)
    s = re.sub(r"\bsto\.?\s", "santo ", s)
    s = re.sub(r"\bgen\.?\s", "general ", s)
    s = re.sub(r"\bmt\.?\s", "mount ", s)
    s = s.replace("&", " and ")
    s = re.sub(r"[^a-z0-9\s]", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def _region_aliases(code: str, name: str, region_name: str) -> list[str]:
    al = {norm_place(name), norm_place(region_name)}
    m = re.match(r"region\s+([ivx]+)(?:-?([ab]))?$", region_name.strip().lower())
    if m:
        num = ROMAN.get(m.group(1), m.group(1))
        sfx = m.group(2) or ""
        roman = m.group(1)
        for v in (f"region {num}{sfx}", f"region {num} {sfx}", f"region {roman}{sfx}", f"region {roman} {sfx}",
                  f"{roman}{sfx}" if sfx else None, f"{num}{sfx}" if sfx else None):
            if v:
                al.add(norm_place(v))
    for extra in REGION_EXTRA_ALIASES.get(code, []):
        al.add(norm_place(extra))
    return sorted(a for a in al if a)


def _city_display(name: str) -> tuple[str, list[str]]:
    base = re.sub(r"\s*\(.*?\)", "", name).strip()
    paren = re.findall(r"\((.*?)\)", name)
    aliases = {norm_place(name), norm_place(base)}
    display = base
    if base.lower().startswith("city of "):
        core = base[8:].strip()
        display = core if core in ("Manila",) else f"{core} City"
        aliases.update({norm_place(core), norm_place(core + " city"), norm_place("city of " + core)})
    for p in paren:
        aliases.add(norm_place(p))
    return display, sorted(a for a in aliases if a)


def build_psgc(src: Path) -> dict:
    load = lambda n: json.loads((src / f"{n}.json").read_text(encoding="utf-8"))  # noqa: E731
    regions, provinces, cities, subs = load("regions"), load("provinces"), load("cities-municipalities"), load("sub-municipalities")
    out = {
        "source": f"{PSGC_API} (public mirror of the Philippine Statistics Authority PSGC publication)",
        "retrieved": dt.date.today().isoformat(),
        "regions": [],
        "provinces": [],
        "cities": [],
        "subMunicipalities": [],
    }
    for r in regions:
        out["regions"].append({
            "code": r["code"], "name": r["name"], "regionName": r["regionName"],
            "display": REGION_DISPLAY.get(r["code"], f"{r['name']} ({r['regionName']})"),
            "aliases": _region_aliases(r["code"], r["name"], r["regionName"]),
        })
    for p in provinces:
        out["provinces"].append({"code": p["code"], "name": p["name"], "region": p["regionCode"],
                                 "aliases": sorted({norm_place(p["name"])})})
    for c in cities:
        display, aliases = _city_display(c["name"])
        out["cities"].append({
            "code": c["code"], "name": c["name"], "display": display, "aliases": aliases,
            "province": c["provinceCode"] or None, "region": c["regionCode"], "isCity": bool(c.get("isCity")),
        })
    manila = next(c for c in cities if c["name"] == "City of Manila")
    for s in subs:
        nm = re.sub(r"\s+I/ii$", "", s["name"]).strip()
        out["subMunicipalities"].append({"code": s["code"], "name": nm, "city": manila["code"], "aliases": [norm_place(nm)]})
    return out


def build_us(census_file: Path) -> dict:
    states: list[dict] = [{"usps": k, "name": v} for k, v in US_STATES.items()]
    counties = []
    fips_by_state: dict[str, str] = {}
    for line in census_file.read_text(encoding="utf-8").splitlines()[1:]:
        parts = line.split("|")
        if len(parts) < 5:
            continue
        st, stfp, cofp, _, name = parts[:5]
        fips_by_state[st] = stfp
        counties.append({"state": st, "fips": stfp + cofp, "name": name})
    for s in states:
        s["fips"] = fips_by_state.get(s["usps"])
    return {"source": CENSUS_COUNTIES, "retrieved": dt.date.today().isoformat(), "states": states, "counties": counties}


def download(dest: Path) -> None:
    import httpx

    dest.mkdir(parents=True, exist_ok=True)
    with httpx.Client(timeout=60, headers={"User-Agent": "UgnayPrototype/0.1 (reference data)"}) as c:
        for n in PSGC_FILES:
            r = c.get(f"{PSGC_API}/{n}.json")
            r.raise_for_status()
            (dest / f"{n}.json").write_bytes(r.content)
        r = c.get(CENSUS_COUNTIES)
        r.raise_for_status()
        (dest / "national_county2020.txt").write_bytes(r.content)


def write_reference(src: Path) -> tuple[Path, Path]:
    paths.REFERENCE.mkdir(parents=True, exist_ok=True)
    ph = paths.REFERENCE / "psgc_ph.json"
    us = paths.REFERENCE / "us_geo.json"
    ph.write_text(json.dumps(build_psgc(src), ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8", newline="\n")
    us.write_text(json.dumps(build_us(src / "national_county2020.txt"), ensure_ascii=False, separators=(",", ":")) + "\n",
                  encoding="utf-8", newline="\n")
    return ph, us

"""Hand-maintained inputs: seed files, manual CSV imports, verified facts, and a MentalHealthPH export."""

from __future__ import annotations

import csv
import datetime as dt
import json
import re
from pathlib import Path

import yaml

from ugnay import config, paths
from ugnay.adapters.base import SourceRecord, now_iso
from ugnay.http import content_hash

DAYS = {"sun": 0, "mon": 1, "tue": 2, "wed": 3, "thu": 4, "fri": 5, "sat": 6}
MANUAL_FILES = {"nowserving_manual.csv": "manual_nowserving", "pscap_manual.csv": "manual_pscap", "other_manual.csv": "manual_other"}
FORMAT_WORDS = {"video": "video", "online": "video", "phone": "phone", "call": "phone", "text": "text_chat", "chat": "text_chat",
                "in person": "in_person", "in-person": "in_person", "face to face": "in_person", "face-to-face": "in_person"}


def slug(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", (s or "").lower()).strip("-")


def split(value) -> list[str]:
    if value is None:
        return []
    if isinstance(value, list):
        return [str(v).strip() for v in value if str(v).strip()]
    return [v.strip() for v in str(value).split(";") if v.strip()]


def truthy(value) -> bool | None:
    if value is None or str(value).strip() == "":
        return None
    return str(value).strip().lower() in ("1", "true", "yes", "y", "oo")


def parse_weekly(items: list[str]) -> list[dict]:
    """'Mon 18:00-21:00' -> {'day': 1, 'start': '18:00', 'end': '21:00'}"""
    out = []
    for it in items:
        m = re.match(r"(?i)\s*(sun|mon|tue|wed|thu|fri|sat)[a-z]*\.?\s+(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})", it)
        if m:
            out.append({"day": DAYS[m.group(1).lower()], "start": m.group(2).zfill(5), "end": m.group(3).zfill(5)})
    return out


def _vocab_codes(vocab: str, values: list[str]) -> tuple[list[str], list[str]]:
    """Split values into known vocabulary codes (by code or English label) and leftover free text."""
    tax = config.taxonomy().get(vocab, {})
    by_label = {v.get("en", "").lower(): k for k, v in tax.items()}
    codes, text = [], []
    for v in values:
        key = v.strip()
        if key in tax:
            codes.append(key)
        elif key.lower() in by_label:
            codes.append(by_label[key.lower()])
        else:
            text.append(key)
    return codes, text


def _profession(value: str | None) -> str | None:
    if not value:
        return None
    codes, _ = _vocab_codes("professions", [value])
    if codes:
        return codes[0]
    low = value.lower()
    for word, code in (("psychiatr", "psychiatrist"), ("psycholog", "psychologist"), ("psychometric", "psychometrician"),
                       ("guidance", "guidance_counselor"), ("social work", "social_worker"), ("counsel", "counselor"),
                       ("lmft", "licensed_therapist"), ("lcsw", "social_worker"), ("lpc", "licensed_therapist"),
                       ("psychotherap", "psychotherapist")):
        if word in low:
            return code
    return "other_clinical"


def _record(source_id: str, ext: str, entity: str, draft: dict, url: str | None, observed: str | None, raw: str,
            raw_path: str) -> SourceRecord:
    return SourceRecord(key=f"{source_id}:{ext}", sourceId=source_id, externalId=ext, entityType=entity, url=url,
                        fetchedAt=now_iso(), sourceModified=observed, contentHash=content_hash(raw), rawPaths=[raw_path],
                        draft=draft)


# ----------------------------------------------------------------------------- CSV imports
def row_to_draft(row: dict) -> tuple[str, dict]:
    entity = (row.get("entity_type") or "provider").strip().lower() or "provider"
    country = (row.get("country") or "PH").strip().upper() or "PH"
    addresses = []
    if country == "US" and row.get("province_or_state"):
        addresses.append({"us": {"state": row["province_or_state"].strip(), "county": None, "city": (row.get("city") or "").strip() or None},
                          "street": (row.get("address") or "").strip() or None})
    else:
        texts = [row.get(k, "").strip() for k in ("address", "city", "province_or_state", "region") if row.get(k, "").strip()]
        if texts:
            addresses.append({"texts": texts, "street": (row.get("address") or "").strip() or None})
    spec_codes, spec_text = _vocab_codes("specialties", split(row.get("specialties")))
    conc_codes, conc_text = _vocab_codes("concerns", split(row.get("concerns")))
    pop_codes, pop_text = _vocab_codes("populations", split(row.get("populations")))
    formats = []
    for f in split(row.get("formats")):
        code = FORMAT_WORDS.get(f.lower(), f if f in config.taxonomy()["formats"] else None)
        if code and code not in formats:
            formats.append(code)
    fee_min = row.get("fee_min") or None
    fee_max = row.get("fee_max") or fee_min
    draft = {
        "name": (row.get("display_name") or "").strip(),
        "profession": _profession(row.get("profession")) if entity == "provider" else None,
        "kind": (row.get("profession") or None) if entity != "provider" else None,
        "credentials": split(row.get("credentials")),
        "languages": [{"label": lang, "evidence": (row.get("language_evidence") or "stated_by_source").strip()}
                      for lang in split(row.get("languages"))],
        "phones": split(row.get("phones")),
        "emails": split(row.get("emails")),
        "links": [x for x in [row.get("website")] if x],
        "bookingUrl": (row.get("booking_url") or "").strip() or None,
        "addresses": addresses,
        "country": country,
        "formats": formats,
        "onlineOnly": bool(truthy(row.get("online_only"))),
        "directCodes": {"specialties": spec_codes, "concerns": conc_codes, "populations": pop_codes},
        "specialtiesText": spec_text + conc_text + pop_text,
        "cost": {
            "amountMin": float(fee_min) if fee_min else None,
            "amountMax": float(fee_max) if fee_max else None,
            "currency": (row.get("currency") or "").strip().upper() or None,
            "unit": (row.get("fee_unit") or "").strip().lower() or None,
            "free": truthy(row.get("free")),
            "slidingScale": truthy(row.get("sliding_scale")),
            "paymentMethods": split(row.get("payment_methods")),
            "insuranceAccepted": [],
            "notes": None,
        },
        "availability": {
            "timezone": (row.get("timezone") or "").strip() or ("Asia/Manila" if country == "PH" else None),
            "weekly": parse_weekly(split(row.get("weekly_hours"))),
            "byAppointmentOnly": None,
            "asOf": (row.get("entered_on") or "").strip() or None,
            "notes": None,
        },
        "acceptingNewClients": truthy(row.get("accepting_new_clients")),
        "licenses": [{"jurisdiction": row["license_jurisdiction"].strip(), "type": (row.get("license_type") or "").strip() or None,
                      "number": (row.get("license_number") or "").strip() or None, "status": None, "verifiedAt": None,
                      "sourceId": None}] if (row.get("license_jurisdiction") or "").strip() else [],
        "description": (row.get("description") or "").strip() or None,
        "notes": (row.get("notes") or "").strip() or None,
        "derivedFrom": "manual",
    }
    return entity, draft


def read_manual_imports() -> list[SourceRecord]:
    out: list[SourceRecord] = []
    for fname, source_id in MANUAL_FILES.items():
        p = paths.IMPORTS / fname
        if not p.exists():
            continue
        text = p.read_text(encoding="utf-8-sig")
        rel = str(p.relative_to(paths.ROOT)).replace("\\", "/")
        for i, row in enumerate(csv.DictReader(text.splitlines())):
            if not (row.get("display_name") or "").strip():
                continue
            entity, draft = row_to_draft(row)
            ext = f"{slug(draft['name'])}-{slug(row.get('city') or '') or i}"
            out.append(_record((row.get("source_id") or source_id).strip() or source_id, ext, entity, draft,
                               (row.get("source_url") or "").strip() or None, (row.get("entered_on") or "").strip() or None,
                               json.dumps(row, sort_keys=True), rel))
    return out


def read_mentalhealthph_export(folder: Path) -> list[SourceRecord]:
    """Read a MentalHealthPH export (CSV with the template's columns, or JSON list of objects with the same keys)."""
    out: list[SourceRecord] = []
    for p in sorted(folder.iterdir()):
        rel = str(p.relative_to(paths.ROOT)).replace("\\", "/")
        if p.suffix.lower() == ".csv":
            rows = list(csv.DictReader(p.read_text(encoding="utf-8-sig").splitlines()))
        elif p.suffix.lower() == ".json":
            rows = json.loads(p.read_text(encoding="utf-8"))
        else:
            continue
        for i, row in enumerate(rows):
            row = {k: ("; ".join(v) if isinstance(v, list) else ("" if v is None else str(v))) for k, v in row.items()}
            if not row.get("display_name"):
                continue
            row.setdefault("entity_type", "organization")
            entity, draft = row_to_draft(row)
            out.append(_record("mentalhealthph", f"export-{slug(draft['name'])}-{i}", entity, draft, row.get("source_url") or None,
                               row.get("entered_on") or None, json.dumps(row, sort_keys=True), rel))
    return out


# ----------------------------------------------------------------------------- seeds
def read_seeds() -> list[SourceRecord]:
    out: list[SourceRecord] = []
    today = dt.date.today().isoformat()

    sp = paths.SEEDS / "sample_providers.yaml"
    data = yaml.safe_load(sp.read_text(encoding="utf-8"))
    defaults = data.get("defaults", {})
    rel = str(sp.relative_to(paths.ROOT)).replace("\\", "/")
    for p in data["providers"]:
        loc = p["location"]
        draft = {
            "name": p["displayName"],
            "profession": p["profession"],
            "credentials": p.get("credentials", []),
            "languages": [{"label": lang, "evidence": defaults.get("languageEvidence", "stated_by_source")} for lang in p.get("languages", [])],
            "phones": [p["phone"]] if p.get("phone") else [],
            "phoneRegion": "US",
            "emails": [f"{p['key']}@example.org"],
            "links": [f"https://example.org/{p['key']}"],
            "addresses": [{"us": {"state": loc["state"], "county": loc.get("county"), "city": loc.get("city")}, "street": None}],
            "country": "US",
            "formats": p.get("formats", []),
            "onlineOnly": bool(p.get("onlineOnly", False)),
            "directCodes": {k: p.get(k, []) for k in ("specialties", "concerns", "populations", "approaches")},
            "cost": {**{"amountMin": None, "amountMax": None, "currency": None, "unit": None, "free": None, "slidingScale": None,
                        "paymentMethods": [], "insuranceAccepted": [], "notes": None}, **p.get("cost", {})},
            "availability": {"timezone": p.get("timezone"), "weekly": parse_weekly(p.get("weekly", [])),
                             "byAppointmentOnly": None, "asOf": today, "notes": None},
            "acceptingNewClients": p.get("acceptingNewClients"),
            "licenses": [{**{"type": None, "number": None, "status": None, "verifiedAt": None, "sourceId": None}, **lic}
                         for lic in p.get("licenses", [])],
            "accessibility": p.get("accessibility", {}),
            "description": defaults.get("description"),
            "isPlaceholder": True,
            "derivedFrom": "seed",
        }
        out.append(_record("seed", p["key"], "provider", draft, None, today, json.dumps(p, sort_keys=True), rel))

    op = paths.SEEDS / "organizations.yaml"
    rel = str(op.relative_to(paths.ROOT)).replace("\\", "/")
    for o in yaml.safe_load(op.read_text(encoding="utf-8"))["organizations"]:
        draft = {
            "name": o["displayName"], "kind": o.get("kind"), "classificationCode": o.get("classification"),
            "description": o.get("description"), "links": [o["website"]] if o.get("website") else [],
            "addresses": [{"texts": [o["address"]], "street": o["address"]}] if o.get("address") else [],
            "country": o.get("country", "PH"), "sourceUrls": o.get("sources", []), "derivedFrom": "seed",
        }
        out.append(_record("seed", o["key"], "organization", draft, (o.get("sources") or [None])[0], today,
                           json.dumps(o, sort_keys=True), rel))

    rp = paths.SEEDS / "resources.yaml"
    rel = str(rp.relative_to(paths.ROOT)).replace("\\", "/")
    for r in yaml.safe_load(rp.read_text(encoding="utf-8"))["resources"]:
        draft = {
            "name": r["displayName"], "resourceKind": r["kind"], "country": r.get("country"), "audience": r.get("audience"),
            "description": r.get("description"), "resourceUrl": r.get("url"), "verifiedAt": r.get("verifiedAt"),
            "channels": r.get("channels", []),
            "languages": [{"label": lang, "evidence": "stated_by_source"} for lang in r.get("languages", [])],
            "sourceUrls": r.get("sources", []), "derivedFrom": "seed",
        }
        out.append(_record("seed", r["key"], "resource", draft, (r.get("sources") or [r.get("url")])[0], r.get("verifiedAt"),
                           json.dumps(r, sort_keys=True), rel))
    return out


# ----------------------------------------------------------------------------- verified facts
def read_verifications() -> list[dict]:
    p = paths.IMPORTS / "verifications.csv"
    if not p.exists():
        return []
    out = []
    for row in csv.DictReader(p.read_text(encoding="utf-8-sig").splitlines()):
        if not (row.get("entity_id") and row.get("field")):
            continue
        out.append({
            "entityId": row["entity_id"].strip(), "field": row["field"].strip(), "value": (row.get("value") or "").strip(),
            "method": (row.get("method") or "").strip() or None, "verifiedBy": (row.get("verified_by") or "").strip() or None,
            "observedAt": (row.get("verified_on") or "").strip() or None, "note": (row.get("note") or "").strip() or None,
        })
    return out

"""Claims and field resolution.

Every value about an entity is stored as a claim (value + source + date + kind of evidence). For each field, the
published value is chosen by: evidence strength (verified > self_reported > stated_by_source > inferred), then the
source's trust rank for that kind of field (config/sources.yaml), then the most recent observation. Multi-valued
fields take the union, each value keeping its own provenance.
"""

from __future__ import annotations

import hashlib
import json
from typing import Any, Iterable

from ugnay import config
from ugnay.models import EVIDENCE_RANK
from ugnay.normalize.geo import location_key, specificity

FIELD_GROUP = {
    "displayName": "identity", "name": "identity", "credentials": "identity", "profession": "identity",
    "membership": "identity", "licenses": "identity", "audience": "identity", "country": "identity",
    "verifiedAt": "identity", "sourceProfile": "identity", "affiliations": "identity",
    "record.published": "identity", "record.reviewerNotes": "identity",
    "contact.phones": "contact", "contact.phoneNotes": "contact", "contact.emails": "contact", "contact.website": "contact",
    "contact.bookingUrl": "contact", "contact.socials": "contact", "locations": "contact", "description": "contact",
    "channels": "contact", "url": "contact",
    "cost": "practice", "availability": "practice", "formats": "practice", "onlineOnly": "practice",
    "acceptingNewClients": "practice", "specialties": "practice", "concerns": "practice", "populations": "practice",
    "approaches": "practice",
    "kind": "organization", "classification": "organization", "services": "organization", "mhpssLevel": "organization",
    "delivery": "organization", "payment": "organization", "inclusivityTags": "organization",
    "languages": "languages", "accessibility": "languages",
}
MULTI = {"credentials", "membership", "licenses", "contact.phones", "contact.phoneNotes", "contact.emails",
         "contact.socials", "locations", "formats", "specialties", "concerns", "populations", "approaches", "services",
         "payment", "inclusivityTags", "languages", "channels", "sourceProfile", "affiliations"}
SKIP_FIELDS = {"sourceUrls", "affiliationsRaw"}


def canonical(value: Any) -> str:
    return json.dumps(value, sort_keys=True, ensure_ascii=False, default=str)


def claim_id(entity_type: str, entity_id: str, field: str, value: Any, source_record: str | None, source_id: str) -> str:
    raw = f"{entity_type}|{entity_id}|{field}|{canonical(value)}|{source_record or ''}|{source_id}"
    return hashlib.sha1(raw.encode("utf-8")).hexdigest()[:24]


def make_claim(entity_type: str, entity_id: str, field: str, value: Any, source_id: str, source_record: str | None,
               observed: str | None, evidence: str, extractor: str, note: str | None = None) -> dict:
    return {
        "id": claim_id(entity_type, entity_id, field, value, source_record, source_id),
        "entityType": entity_type, "entityId": entity_id, "field": field, "value": value, "sourceId": source_id,
        "sourceRecordId": source_record, "observedAt": observed, "evidence": evidence, "extractor": extractor,
        "note": note, "active": True,
    }


def _empty(v: Any) -> bool:
    return v is None or v == "" or v == [] or v == {}


def claims_from_draft(draft, entity_id: str, extractor: str) -> list[dict]:
    out: list[dict] = []
    for field, value in draft.fields.items():
        if field in SKIP_FIELDS or _empty(value):
            continue
        if field == "cost" and not any(not _empty(v) for v in value.values()):
            continue
        if field == "availability" and not (value.get("weekly") or value.get("byAppointmentOnly") or value.get("notes")):
            continue
        if field == "accessibility" and not any(not _empty(v) and v is not False for v in value.values()):
            continue
        if field == "onlineOnly" and value is False:
            continue
        values = value if field in MULTI else [value]
        for v in values:
            if _empty(v):
                continue
            evidence = v.get("evidence", "stated_by_source") if field == "languages" else "stated_by_source"
            if draft.derivedFrom == "affiliation" and field == "kind":
                evidence = "inferred"  # guessed from the "CLINIC" or "HOSPITAL" heading on a psychiatrist's profile
            out.append(make_claim(draft.entityType, entity_id, field, v, draft.sourceId, draft.key, draft.observedAt,
                                  evidence, extractor))
    if draft.derivedFrom != "affiliation":
        for url in draft.fields.get("sourceUrls", []):
            out.append(make_claim(draft.entityType, entity_id, "sourceProfile", {"sourceId": draft.sourceId, "url": url},
                                  draft.sourceId, draft.key, draft.observedAt, "stated_by_source", extractor))
    return out


# ----------------------------------------------------------------------------- resolution
def _trust_index(source_id: str, group: str) -> int:
    order = config.trust().get(group, [])
    if source_id in order:
        return order.index(source_id)
    return len(order) + 1


def _rank(c: dict) -> tuple:
    group = FIELD_GROUP.get(c["field"], "identity")
    obs = c.get("observedAt") or ""
    return (EVIDENCE_RANK.get(c["evidence"], 9), _trust_index(c["sourceId"], group), 0 if obs else 1, _neg(obs))


def _neg(s: str) -> str:
    # Sort newest first by inverting characters of the ISO date (no timestamps needed).
    return "".join(chr(0x10FFFF - ord(ch)) for ch in s)


def _multi_key(field: str, v: Any) -> str:
    if field == "languages":
        return v.get("code", "") + "|" + ",".join(v.get("codeSwitching") or []) + ("|" + (v.get("label") or "") if v.get("code") == "und" else "")
    if field == "locations":
        return location_key(v)
    if field == "membership":
        return canonical([v.get("body"), v.get("tier"), v.get("since")])
    if field == "licenses":
        return canonical([v.get("jurisdiction"), v.get("type"), v.get("number")])
    if field == "sourceProfile":
        return v.get("url", "")
    if field == "affiliations":
        return v.get("organizationId", "")
    if field == "channels":
        return canonical([v.get("type"), v.get("value")])
    return canonical(v)


def resolve_fields(claims: Iterable[dict]) -> tuple[dict[str, Any], dict[str, dict]]:
    """Return (values, provenance) for one entity's active claims."""
    by_field: dict[str, list[dict]] = {}
    for c in claims:
        if c.get("active", True):
            by_field.setdefault(c["field"], []).append(c)
    values: dict[str, Any] = {}
    prov: dict[str, dict] = {}
    for field, cs in by_field.items():
        cs = sorted(cs, key=_rank)
        best = cs[0]
        if field == "accessibility":
            merged: dict[str, Any] = {"signLanguages": []}
            for c in cs:
                for k, v in (c["value"] or {}).items():
                    if k == "signLanguages":
                        merged["signLanguages"] += [x for x in v if x not in merged["signLanguages"]]
                    elif v is True or (v is False and merged.get(k) is None):
                        merged[k] = v
            values[field] = merged
            prov[field] = {"sourceIds": sorted({c["sourceId"] for c in cs}), "evidence": best["evidence"],
                           "observedAt": max((c.get("observedAt") or "" for c in cs), default="") or None}
            continue
        if field in MULTI:
            groups: dict[str, list[dict]] = {}
            order: list[str] = []
            for c in cs:
                k = _multi_key(field, c["value"])
                if k not in groups:
                    groups[k] = []
                    order.append(k)
                groups[k].append(c)
            items = []
            for k in order:
                g = groups[k]
                top = g[0]
                v = top["value"]
                if field == "languages":
                    v = {**v, "evidence": top["evidence"],
                         "sourceIds": sorted({c["sourceId"] for c in g if EVIDENCE_RANK[c["evidence"]] <= EVIDENCE_RANK[top["evidence"]]})}
                elif field == "locations":
                    v = max((c["value"] for c in g), key=specificity)
                    v = {**v, "sourceIds": sorted({s for c in g for s in (c["value"].get("sourceIds") or [c["sourceId"]])})}
                items.append(v)
            values[field] = items
            prov[field] = {"sourceIds": sorted({c["sourceId"] for c in cs}), "evidence": best["evidence"],
                           "observedAt": max((c.get("observedAt") or "" for c in cs), default="") or None}
        else:
            values[field] = best["value"]
            same = [c for c in cs if canonical(c["value"]) == canonical(best["value"])]
            prov[field] = {"sourceIds": sorted({c["sourceId"] for c in same}), "evidence": best["evidence"],
                           "observedAt": best.get("observedAt")}
    return values, prov


def conflicts(claims: Iterable[dict], fields: tuple[str, ...]) -> list[str]:
    """Single-valued fields where two sources state different values with source-level evidence or better."""
    out = []
    by_field: dict[str, dict[str, set[str]]] = {}
    for c in claims:
        if c["field"] in fields and EVIDENCE_RANK.get(c["evidence"], 9) <= EVIDENCE_RANK["stated_by_source"]:
            by_field.setdefault(c["field"], {}).setdefault(canonical(c["value"]), set()).add(c["sourceId"])
    for field, vals in by_field.items():
        if len(vals) > 1:
            srcs = set().union(*vals.values())
            if len(srcs) > 1:
                out.append(field)
    return out

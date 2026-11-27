"""Flags: problems the pipeline finds in each record, for the review console."""

from __future__ import annotations

import datetime as dt

from ugnay.models import EVIDENCE_RANK

STALE_DAYS = 548  # about 18 months
LABELS = {
    "MISSING_LOCATION": "No city or region, and not marked online-only",
    "MISSING_COORDINATES": "Has an address but no map coordinates",
    "NO_CONTACT": "No phone, email, website or booking link",
    "POSSIBLE_DUPLICATE": "May be the same as another record; waiting for review",
    "CONFLICTING_VALUES": "Sources disagree on a field",
    "STALE": "Not updated or verified in about 18 months",
    "LANGUAGE_UNVERIFIED": "No language confirmed by a person or stated by a source",
    "LICENSE_NOT_VERIFIED": "License not checked against a regulator",
    "LICENSED_ELSEWHERE": "Not licensed in a US state; whether they can see US clients is unknown",
    "NON_CLINICAL": "Not a licensed mental health professional",
    "INVALID_CONTACT": "A phone number or email could not be read",
    "UNKNOWN_LANGUAGE_LABEL": "A language label is not in our list",
    "SAMPLE_LISTING": "Sample record for the prototype, not a real person",
    "UNCLAIMED_NO_CONSENT": "Listed from a public source without the provider's consent",
}
INFORMATIONAL = {"MISSING_COORDINATES", "LICENSED_ELSEWHERE", "UNCLAIMED_NO_CONSENT", "SAMPLE_LISTING", "LICENSE_NOT_VERIFIED"}


def _has_contact(e: dict) -> bool:
    c = e.get("contact") or {}
    return bool(c.get("phones") or c.get("phoneNotes") or c.get("emails") or c.get("website") or c.get("bookingUrl")
                or c.get("socials") or e.get("channels") or e.get("url"))


def compute(entity_type: str, e: dict, *, conflicts: list[str], open_pairs: int, unparsed: list[str],
            today: dt.date) -> dict[str, str]:
    """Return {flag code: detail} for one resolved entity."""
    flags: dict[str, str] = {}
    locs = e.get("locations") or []
    if entity_type in ("provider", "organization"):
        if not any(loc.get("locality") or loc.get("admin1") for loc in locs) and not e.get("onlineOnly"):
            flags["MISSING_LOCATION"] = LABELS["MISSING_LOCATION"]
        if locs and not any(loc.get("geo") for loc in locs):
            flags["MISSING_COORDINATES"] = LABELS["MISSING_COORDINATES"]
    if not _has_contact(e):
        flags["NO_CONTACT"] = LABELS["NO_CONTACT"]
    if open_pairs:
        flags["POSSIBLE_DUPLICATE"] = f"{open_pairs} possible duplicate(s) waiting for review"
    if conflicts:
        flags["CONFLICTING_VALUES"] = "Sources disagree on: " + ", ".join(sorted(conflicts))
    rec = e.get("record") or {}
    last = rec.get("lastVerified") or rec.get("lastSourceUpdate")
    if last and not rec.get("isPlaceholder"):
        try:
            age = (today - dt.date.fromisoformat(last[:10])).days
            if age > STALE_DAYS:
                flags["STALE"] = f"Last updated {last[:10]} ({age // 30} months ago)"
        except ValueError:
            pass
    if entity_type == "provider":
        langs = e.get("languages") or []
        if not any(EVIDENCE_RANK.get(l.get("evidence"), 9) <= EVIDENCE_RANK["stated_by_source"] for l in langs):
            flags["LANGUAGE_UNVERIFIED"] = LABELS["LANGUAGE_UNVERIFIED"]
        lic = e.get("licenses") or []
        if not any(x.get("verifiedAt") for x in lic):
            flags["LICENSE_NOT_VERIFIED"] = LABELS["LICENSE_NOT_VERIFIED"]
        if not any(str(x.get("jurisdiction", "")).startswith("US-") for x in lic):
            flags["LICENSED_ELSEWHERE"] = LABELS["LICENSED_ELSEWHERE"]
        if e.get("profession") == "non_clinical":
            flags["NON_CLINICAL"] = LABELS["NON_CLINICAL"]
    if unparsed and not rec.get("isPlaceholder"):
        flags["INVALID_CONTACT"] = "Could not read: " + "; ".join(unparsed[:3])
    if any(l.get("code") == "und" for l in e.get("languages") or []):
        flags["UNKNOWN_LANGUAGE_LABEL"] = "Unknown label: " + ", ".join(l["label"] for l in e["languages"] if l.get("code") == "und")
    if rec.get("isPlaceholder"):
        flags["SAMPLE_LISTING"] = LABELS["SAMPLE_LISTING"]
    lst = e.get("listing") or {}
    if lst.get("status") == "unclaimed" and lst.get("consentStatus") == "not_obtained":
        flags["UNCLAIMED_NO_CONSENT"] = LABELS["UNCLAIMED_NO_CONSENT"]
    return flags

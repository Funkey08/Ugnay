"""Turns raw source records into normalized drafts: one draft per listing (plus organization drafts for the
clinics and hospitals a psychiatrist lists as affiliations)."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

from ugnay.normalize import contact, names
from ugnay.normalize.geo import gazetteer, location_key, specificity
from ugnay.normalize.languages import parse_language_labels
from ugnay.normalize.taxonomy import map_keywords, map_terms, merge_into

COMMON_ORG_WORDS = {
    "private", "clinic", "clinics", "medical", "center", "centre", "hospital", "hospitals", "office", "the", "and", "of",
    "arts", "building", "bldg", "tower", "plaza", "consultation", "online", "telemedicine", "health", "mental", "home",
    "services", "service", "room", "suite", "unit", "department", "dept", "psychiatry", "psychiatric", "psychology",
    "wellness", "city", "general", "regional", "provincial", "district", "doctors", "doctor", "md",
}


@dataclass
class Draft:
    key: str
    sourceId: str
    entityType: str
    url: str | None
    observedAt: str | None
    fetchedAt: str
    name: str
    fields: dict[str, Any] = field(default_factory=dict)
    pn: names.ParsedName | None = None
    isPlaceholder: bool = False
    derivedFrom: str = "listing"
    parentKey: str | None = None
    unparsedPhones: list[str] = field(default_factory=list)
    unmappedTerms: list[str] = field(default_factory=list)


def _date(s: str | None) -> str | None:
    return s[:10] if s else None


def _locations(draft: dict, source_id: str) -> list[dict]:
    g = gazetteer()
    out: list[dict] = []
    for a in draft.get("addresses") or []:
        loc = None
        if a.get("us"):
            us = a["us"]
            try:
                loc = g.us_location(us["state"], us.get("county"), us.get("city"), street=a.get("street"),
                                    label=a.get("label"), source_ids=[source_id])
            except KeyError:
                loc = None
        else:
            loc = g.resolve(*(a.get("texts") or []), label=a.get("label"), street=a.get("street"),
                            postal_code=a.get("postalCode"), source_ids=[source_id])
            if loc and a.get("geo"):
                loc["geo"] = {"lat": a["geo"]["lat"], "lng": a["geo"]["lng"], "precision": "street"}
        if loc:
            out.append(loc)
    if not out and draft.get("regionHint"):
        loc = g.resolve(*draft["regionHint"], source_ids=[source_id])
        if loc:
            out.append(loc)
    # Deduplicate, keeping the most specific version of each place.
    best: dict[str, dict] = {}
    for loc in out:
        k = location_key(loc)
        if k not in best or specificity(loc) > specificity(best[k]):
            best[k] = loc
    return list(best.values())


def _contact(draft: dict, region: str) -> tuple[dict, list[str]]:
    phones, notes, unparsed = [], [], []
    for p in draft.get("phones") or []:
        n, nt, un = contact.normalize_phones(p, region=region)
        phones += [x for x in n if x not in phones]
        notes += nt
        unparsed += un
    website, socials = contact.split_links(draft.get("links") or [])
    emails: list[str] = []
    for e in draft.get("emails") or []:
        emails += [x for x in contact.normalize_emails(e) if x not in emails]
    c = {"contact.phones": phones, "contact.phoneNotes": notes + [f"Number as listed: {u}" for u in unparsed],
         "contact.emails": emails, "contact.website": website, "contact.socials": socials,
         "contact.bookingUrl": contact.normalize_url(draft.get("bookingUrl"))}
    return c, unparsed


def _vocab(draft: dict, source_id: str, unmapped: list[str]) -> dict:
    acc: dict = {}
    for group, terms in (draft.get("terms") or {}).items():
        merge_into(acc, map_terms(source_id, group, terms, unmapped))
    if draft.get("specialtiesText"):
        merge_into(acc, map_keywords(draft["specialtiesText"]))
    for k, v in (draft.get("directCodes") or {}).items():
        merge_into(acc, {k: v})
    return acc


def normalize_record(rec: dict) -> list[Draft]:
    d = rec["draft"]
    sid = rec["sourceId"]
    et = rec["entityType"]
    observed = _date(rec.get("sourceModified")) or _date(rec.get("fetchedAt"))
    region = d.get("phoneRegion") or ("US" if d.get("country") == "US" else "PH")
    unmapped: list[str] = []
    vocab = _vocab(d, sid, unmapped)
    locs = _locations(d, sid)
    cfields, unparsed = _contact(d, region)
    langs = []
    for lang in d.get("languages") or []:
        langs += parse_language_labels([lang["label"]], lang.get("evidence", "stated_by_source"), sid)
    raw_name = " ".join((d.get("name") or "").split())  # some sources put line breaks inside names
    drafts: list[Draft] = []

    common = {
        "languages": langs,
        "locations": locs,
        "formats": list(dict.fromkeys((vocab.get("formats") or []) + list(d.get("formats") or []))),
        "onlineOnly": bool(d.get("onlineOnly")),
        "description": d.get("description"),
        "specialties": vocab.get("specialties", []),
        "concerns": vocab.get("concerns", []),
        "populations": vocab.get("populations", []),
        "approaches": vocab.get("approaches", []),
        "accessibility": d.get("accessibility") or {},
        **cfields,
    }
    if "deaf_inclusive" in (vocab.get("inclusivityTags") or []):
        common["accessibility"] = {**common["accessibility"], "deafInclusive": True}
    if "persons_with_visual_impairment" in (vocab.get("inclusivityTags") or []):
        common["accessibility"] = {**common["accessibility"], "visualImpairmentSupport": True}

    if et == "provider":
        pn = names.parse_person_name(raw_name)
        display = pn.display() or raw_name
        f = {
            **common,
            "displayName": display,
            "name": {"given": pn.given, "middle": pn.middle, "middleInitial": pn.middle_initial, "surnames": pn.surnames,
                     "suffix": pn.suffix, "nicknames": pn.nicknames},
            "credentials": list(dict.fromkeys(pn.credentials + [names.canonical_credential(c) for c in d.get("credentials") or []])),
            "profession": d.get("profession"),
            "membership": d.get("membership") or [],
            "licenses": d.get("licenses") or [],
            "cost": d.get("cost"),
            "availability": d.get("availability") or ({"timezone": None, "weekly": [], "byAppointmentOnly": True, "asOf": observed,
                                                        "notes": None} if d.get("byAppointmentOnly") else None),
            "acceptingNewClients": d.get("acceptingNewClients"),
            "affiliationsRaw": [],
        }
        draft = Draft(rec["key"], sid, et, rec.get("url"), observed, rec["fetchedAt"], display, f, pn,
                      bool(d.get("isPlaceholder")), d.get("derivedFrom") or "listing", None, unparsed, unmapped)
        drafts.append(draft)
        # Clinics and hospitals listed as affiliations become organization drafts.
        for i, aff in enumerate(d.get("affiliations") or []):
            aname = " ".join((aff.get("name") or "").split()).strip(" .,;")
            key_tokens = names.org_name_key(aname).split()
            generic = not key_tokens or all(t in COMMON_ORG_WORDS for t in key_tokens) or len(aname) < 5
            akey = f"{rec['key']}#aff{i}"
            if not generic:
                f["affiliationsRaw"].append({"key": akey, "name": aname, "role": aff.get("role")})
                adraft = {"name": aname, "phones": aff.get("phones") or [],
                          "addresses": [{"texts": [aff["addressText"]], "street": aff["addressText"], "label": aname}]
                          if aff.get("addressText") else []}
                aloc = _locations(adraft, sid)
                acontact, aunparsed = _contact(adraft, "PH")
                drafts.append(Draft(akey, sid, "organization", rec.get("url"), observed, rec["fetchedAt"], aname, {
                    "displayName": aname, "kind": "hospital" if aff.get("role") == "hospital" else "clinic",
                    "locations": aloc, "languages": [], "formats": ["in_person"], "onlineOnly": False, **acontact,
                }, None, False, "affiliation", rec["key"], aunparsed, []))
    elif et == "organization":
        f = {
            **common,
            "displayName": raw_name,
            "kind": vocab.get("kind") or d.get("kind"),
            "classification": vocab.get("classification") or d.get("classificationCode"),
            "services": vocab.get("services", []),
            "mhpssLevel": d.get("mhpssLevel"),
            "delivery": vocab.get("delivery"),
            "payment": vocab.get("payment", []),
            "inclusivityTags": vocab.get("inclusivityTags", []),
        }
        if f["delivery"] == "online" and not locs:
            f["onlineOnly"] = True
        drafts.append(Draft(rec["key"], sid, et, rec.get("url"), observed, rec["fetchedAt"], raw_name, f, None,
                            bool(d.get("isPlaceholder")), d.get("derivedFrom") or "listing", None, unparsed, unmapped))
    else:  # resource
        channels = list(d.get("channels") or [])
        if not channels:
            for p in cfields["contact.phones"]:
                channels.append({"type": "call", "value": p, "hours": None, "languages": [], "notes": None})
            if cfields["contact.website"]:
                channels.append({"type": "website", "value": cfields["contact.website"], "hours": None, "languages": [], "notes": None})
            for s in cfields["contact.socials"][:1]:
                channels.append({"type": "website", "value": s, "hours": None, "languages": [], "notes": None})
        f = {
            "displayName": raw_name,
            "kind": d.get("resourceKind") or "info",
            "description": d.get("description"),
            "audience": d.get("audience"),
            "country": d.get("country"),
            "channels": [{"type": c.get("type"), "value": str(c.get("value")), "hours": c.get("hours"),
                          "languages": list(c.get("languages") or []), "notes": c.get("notes")} for c in channels],
            "languages": langs,
            "url": d.get("resourceUrl") or cfields["contact.website"],
            "verifiedAt": d.get("verifiedAt"),
            "locations": locs,
        }
        drafts.append(Draft(rec["key"], sid, et, rec.get("url"), observed, rec["fetchedAt"], raw_name, f, None,
                            False, d.get("derivedFrom") or "listing", None, unparsed, unmapped))
    for dr in drafts:
        dr.fields["sourceUrls"] = list(dict.fromkeys([u for u in ([rec.get("url")] + list(d.get("sourceUrls") or [])) if u]))
    return drafts

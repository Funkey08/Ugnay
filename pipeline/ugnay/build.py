"""`ugnay build`: drafts -> matching -> entities with resolved fields -> flags -> documents for Firestore."""

from __future__ import annotations

import datetime as dt
import hashlib
import json
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

from ugnay import config, paths
from ugnay.adapters.base import read_records
from ugnay.adapters.manual import _profession, read_manual_imports, read_seeds, read_verifications
from ugnay.drafts import Draft, normalize_record
from ugnay.flags import compute as compute_flags
from ugnay.match import Pair, cluster, find_pairs
from ugnay.models import EVIDENCE_RANK, Organization, Provider, Resource, Source
from ugnay.normalize import contact
from ugnay.normalize.geo import gazetteer
from ugnay.normalize.languages import infer_languages, parse_language_labels
from ugnay.resolve import claims_from_draft, conflicts, make_claim, resolve_fields

PREFIX = {"provider": "p_", "organization": "o_", "resource": "r_"}
COLLECTED_SOURCES = ("ppa", "mentalhealthph", "pap", "breakyourstigma", "therapyroute", "saya")


@dataclass
class TeamData:
    claims: list[dict] = field(default_factory=list)
    flags: dict[str, dict] = field(default_factory=dict)  # every existing flag doc, by id
    decisions: dict[str, dict] = field(default_factory=dict)  # pair id -> decision


@dataclass
class BuildResult:
    providers: list[dict]
    organizations: list[dict]
    resources: list[dict]
    claims: list[dict]
    flags: list[dict]
    candidates: list[dict]
    sources: list[dict]
    sourceRecords: list[dict]
    xref: dict[str, str]
    stats: dict[str, Any]


# ----------------------------------------------------------------------------- inputs
def load_records(processed_dir: Path | None = None) -> list[dict]:
    recs: list[dict] = []
    for sid in COLLECTED_SOURCES:
        if processed_dir is None:
            recs += read_records(sid)
        else:
            p = processed_dir / f"{sid}.jsonl"
            if p.exists():
                recs += [json.loads(line) for line in p.read_text(encoding="utf-8").splitlines() if line.strip()]
    recs += [r.__dict__ for r in read_manual_imports()]
    recs += [r.__dict__ for r in read_seeds()]
    return recs


class State:
    """Stable IDs across runs: source record key -> entity id, retired ids -> current id, first-seen dates."""

    def __init__(self, path: Path) -> None:
        self.path = path
        data = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
        self.keys: dict[str, str] = data.get("keys", {})
        self.aliases: dict[str, str] = data.get("aliases", {})
        self.first_seen: dict[str, str] = data.get("firstSeen", {})

    def resolve_alias(self, eid: str) -> str:
        seen = set()
        while eid in self.aliases and eid not in seen:
            seen.add(eid)
            eid = self.aliases[eid]
        return eid

    def save(self) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.path.write_text(json.dumps({"keys": self.keys, "aliases": self.aliases, "firstSeen": self.first_seen},
                                        indent=0, sort_keys=True), encoding="utf-8", newline="\n")


def assign_ids(groups: dict[str, list[str]], drafts: dict[str, Draft], state: State) -> dict[str, str]:
    """Return draft key -> entity id, reusing previous ids where possible."""
    out: dict[str, str] = {}
    used: set[str] = set()
    for _, members in sorted(groups.items(), key=lambda kv: (-len(kv[1]), min(kv[1]))):
        et = drafts[members[0]].entityType
        existing = Counter(state.keys[k] for k in members if k in state.keys and state.keys[k] not in used
                           and state.keys[k].startswith(PREFIX[et]))
        if existing:
            top = max(existing.values())
            eid = min(i for i, n in existing.items() if n == top)
        else:
            eid = PREFIX[et] + hashlib.sha1(min(members).encode()).hexdigest()[:10]
            while eid in used:
                eid = PREFIX[et] + hashlib.sha1(eid.encode()).hexdigest()[:10]
        used.add(eid)
        for k in members:
            old = state.keys.get(k)
            if old and old != eid:
                state.aliases[old] = eid
            state.keys[k] = eid
            out[k] = eid
    state.aliases = {a: b for a, b in state.aliases.items() if a not in used}
    return out


# ----------------------------------------------------------------------------- team claims
def normalize_team_value(fld: str, value: Any) -> Any:
    if fld == "languages":
        if isinstance(value, dict) and value.get("code"):
            from ugnay.normalize.languages import label_for

            return {"code": value["code"], "label": value.get("label") or label_for(value["code"]), "evidence": "verified",
                    "sourceIds": ["team"], "codeSwitching": value.get("codeSwitching") or [], "rawLabel": None}
        parsed = parse_language_labels([str(value)], "verified", "team")
        return parsed[0] if parsed else None
    if fld == "locations":
        if isinstance(value, dict) and value.get("country"):
            return {**value, "sourceIds": ["team"]}
        loc = gazetteer().resolve(str(value), street=None, source_ids=["team"])
        return loc
    if fld == "contact.phones":
        nums, _, _ = contact.normalize_phones(str(value), region="US" if str(value).startswith("+1") else "PH")
        return nums[0] if nums else None
    if fld == "contact.emails":
        e = contact.normalize_emails(str(value))
        return e[0] if e else None
    if fld in ("contact.website", "contact.bookingUrl"):
        return contact.normalize_url(str(value))
    if fld == "profession":
        return _profession(str(value))
    if fld in ("acceptingNewClients", "onlineOnly", "record.published"):
        return value if isinstance(value, bool) else str(value).strip().lower() in ("1", "true", "yes", "y")
    return value


def team_claims(team: TeamData, state: State, entity_types: dict[str, str]) -> tuple[list[dict], list[dict]]:
    """Return (usable team claims with current entity ids, orphans)."""
    out, orphans = [], []
    raw = list(team.claims)
    for v in read_verifications():
        raw.append({"entityId": v["entityId"], "field": v["field"], "value": v["value"], "observedAt": v["observedAt"],
                    "note": " ".join(x for x in (v.get("method") and f"Confirmed by {v['method']}.", v.get("note")) if x) or None,
                    "extractor": f"verifications.csv:{v.get('verifiedBy') or 'team'}"})
    for c in raw:
        eid = state.resolve_alias(c["entityId"])
        et = entity_types.get(eid)
        if not et:
            orphans.append(c)
            continue
        value = normalize_team_value(c["field"], c["value"])
        if value is None:
            orphans.append(c)
            continue
        claim = make_claim(et, eid, c["field"], value, "team", None, (c.get("observedAt") or "")[:10] or None, "verified",
                           c.get("extractor") or "reviewer", c.get("note"))
        claim["active"] = c.get("active", True)
        out.append(claim)
    return out, orphans


# ----------------------------------------------------------------------------- assembly
def _completeness(et: str, e: dict) -> float:
    if et == "provider":
        checks = [e.get("profession"), e.get("locations") or e.get("onlineOnly"),
                  (e.get("contact") or {}).get("phones") or (e.get("contact") or {}).get("emails") or (e.get("contact") or {}).get("website"),
                  any(EVIDENCE_RANK[l["evidence"]] <= 2 for l in e.get("languages") or []),
                  e.get("specialties") or e.get("concerns"), any(v is not None for v in (e.get("cost") or {}).values() if not isinstance(v, list)),
                  (e.get("availability") or {}).get("weekly"), e.get("formats")]
    elif et == "organization":
        checks = [e.get("kind"), e.get("locations"), (e.get("contact") or {}).get("phones") or (e.get("contact") or {}).get("emails"),
                  e.get("services"), e.get("payment"), e.get("delivery")]
    else:
        checks = [e.get("channels"), e.get("description"), e.get("url")]
    return round(sum(1 for c in checks if c) / len(checks), 2)


def _sort_name(et: str, values: dict) -> str:
    if et == "provider":
        n = values.get("name") or {}
        sur = (n.get("surnames") or [None])[0]
        if sur and n.get("given"):
            return f"{sur}, {n['given']}".lower()
    name = (values.get("displayName") or "").lower()
    return name[4:] if name.startswith("the ") else name


def assemble(et: str, eid: str, values: dict, prov: dict) -> dict:
    contact_obj = {"phones": values.get("contact.phones", []), "phoneNotes": values.get("contact.phoneNotes", []),
                   "emails": values.get("contact.emails", []), "website": values.get("contact.website"),
                   "bookingUrl": values.get("contact.bookingUrl"), "socials": values.get("contact.socials", []), "preferred": None}
    if contact_obj["bookingUrl"]:
        contact_obj["preferred"] = "booking"
    elif contact_obj["phones"]:
        contact_obj["preferred"] = "phone"
    elif contact_obj["emails"]:
        contact_obj["preferred"] = "email"
    elif contact_obj["website"]:
        contact_obj["preferred"] = "website"
    prov_out = {k: v for k, v in prov.items() if k not in ("record.published", "record.reviewerNotes")}
    base = {
        "id": eid, "displayName": values.get("displayName") or "(no name)", "sortName": _sort_name(et, values),
        "languages": values.get("languages", []), "locations": values.get("locations", []),
        "sourceProfileUrls": values.get("sourceProfile", []), "provenance": prov_out,
    }
    if et == "provider":
        n = values.get("name") or {}
        doc = {**base, "name": {"given": n.get("given"), "middle": n.get("middle"), "middleInitial": n.get("middleInitial"),
                               "surnames": n.get("surnames") or [], "suffix": n.get("suffix"), "nicknames": n.get("nicknames") or []},
               "credentials": values.get("credentials", []), "profession": values.get("profession"),
               "membership": values.get("membership", []), "specialties": values.get("specialties", []),
               "concerns": values.get("concerns", []), "populations": values.get("populations", []),
               "approaches": values.get("approaches", []), "accessibility": values.get("accessibility") or {},
               "formats": values.get("formats", []), "onlineOnly": bool(values.get("onlineOnly")),
               "affiliations": values.get("affiliations", []), "contact": contact_obj,
               "cost": values.get("cost") or {}, "availability": values.get("availability") or {},
               "acceptingNewClients": values.get("acceptingNewClients"), "licenses": values.get("licenses", []),
               "canServeUsStates": "unknown", "gender": values.get("gender"), "yearsExperience": values.get("yearsExperience"),
               "description": values.get("description")}
    elif et == "organization":
        doc = {**base, "kind": values.get("kind"), "classification": values.get("classification"),
               "services": values.get("services", []), "specialties": values.get("specialties", []),
               "concerns": values.get("concerns", []), "populations": values.get("populations", []),
               "approaches": values.get("approaches", []), "mhpssLevel": values.get("mhpssLevel"),
               "delivery": values.get("delivery"), "payment": values.get("payment", []),
               "inclusivityTags": values.get("inclusivityTags", []), "accessibility": values.get("accessibility") or {},
               "formats": values.get("formats", []), "onlineOnly": bool(values.get("onlineOnly")), "contact": contact_obj,
               "cost": values.get("cost") or {}, "availability": values.get("availability") or {}, "providerIds": [],
               "description": values.get("description")}
    else:
        doc = {**base, "kind": values.get("kind") or "info", "description": values.get("description"),
               "audience": values.get("audience"), "country": values.get("country"), "channels": values.get("channels", []),
               "url": values.get("url"), "verifiedAt": values.get("verifiedAt")}
    return doc


def _consent(drafts: list[Draft], placeholder: bool) -> dict:
    if placeholder:
        return {"status": "sample", "consentStatus": "not_applicable", "consentNote": "Sample listing for the prototype. Not a real person."}
    real = [d for d in drafts if d.sourceId != "seed"]
    if not real:
        return {"status": "unclaimed", "consentStatus": "not_applicable",
                "consentNote": "Public service information added by the Ugnay team from its official pages."}
    srcs = []
    for d in real:
        s = config.sources().get(d.sourceId, {})
        label = f"{s.get('name', d.sourceId)} ({d.url or s.get('url') or 'no link'})"
        if label not in srcs:
            srcs.append(label)
    first = min((d.fetchedAt or "")[:10] for d in real) or dt.date.today().isoformat()
    return {"status": "unclaimed", "consentStatus": "not_obtained",
            "consentNote": f"Listed from {'; '.join(srcs[:4])}{' and others' if len(srcs) > 4 else ''} on {first} without the "
                           f"provider's consent. Prototype only; review before any public launch."}


def build(records: list[dict], team: TeamData, state: State, now: dt.datetime | None = None) -> BuildResult:
    now = now or dt.datetime.now(dt.timezone.utc).replace(microsecond=0)
    now_s = now.isoformat()
    today = now.date()

    drafts_list: list[Draft] = []
    for rec in records:
        drafts_list.extend(normalize_record(rec))
    drafts = {d.key: d for d in drafts_list}

    pairs = find_pairs(drafts_list)
    groups = cluster(drafts_list, pairs, team.decisions)
    key_to_id = assign_ids(groups, drafts, state)
    members: dict[str, list[Draft]] = defaultdict(list)
    for k, eid in key_to_id.items():
        members[eid].append(drafts[k])
    entity_type = {eid: ds[0].entityType for eid, ds in members.items()}

    # Claims from sources (with provider affiliations pointing at organization entities).
    claims: list[dict] = []
    org_providers: dict[str, set[str]] = defaultdict(set)
    for eid, ds in members.items():
        for d in ds:
            claims.extend(claims_from_draft(d, eid, f"adapter:{d.sourceId}"))
            for aff in d.fields.get("affiliationsRaw", []):
                oid = key_to_id.get(aff["key"])
                if oid:
                    org_name = drafts[aff["key"]].name
                    claims.append(make_claim("provider", eid, "affiliations",
                                             {"organizationId": oid, "name": org_name, "role": aff.get("role")},
                                             d.sourceId, d.key, d.observedAt, "stated_by_source", f"adapter:{d.sourceId}"))
                    org_providers[oid].add(eid)
    tclaims, orphans = team_claims(team, state, entity_type)
    claims.extend(tclaims)

    by_entity: dict[str, list[dict]] = defaultdict(list)
    for c in claims:
        by_entity[c["entityId"]].append(c)

    # First pass to get locations, then add inferred languages for clinicians and services in the Philippines.
    for eid, cs in list(by_entity.items()):
        if entity_type[eid] == "resource":
            continue
        values, _ = resolve_fields(cs)
        for code, rule in infer_languages(values.get("locations", [])):
            from ugnay.normalize.languages import label_for

            entry = {"code": code, "label": label_for(code), "evidence": "inferred", "sourceIds": ["inference"],
                     "codeSwitching": [], "rawLabel": None}
            c = make_claim(entity_type[eid], eid, "languages", entry, "inference", None, today.isoformat(), "inferred", f"rule:{rule}")
            claims.append(c)
            cs.append(c)

    # Pairs, now with entity ids.
    open_by_entity: Counter = Counter()
    candidates: list[dict] = []
    seen_pairs = set()
    for p in pairs:
        dec = team.decisions.get(p.id) or {}
        a_id, b_id = key_to_id.get(p.a), key_to_id.get(p.b)
        status = dec.get("status") or ("auto" if p.band == "auto" else "open")
        if status == "open" and a_id == b_id:
            status = "auto"
            p.reasons = p.reasons + ["already merged through another match"]
        if status == "open":
            open_by_entity[a_id] += 1
            open_by_entity[b_id] += 1
        candidates.append({"id": p.id, "entityType": p.entityType, "a": p.a, "b": p.b, "aEntityId": a_id, "bEntityId": b_id,
                           "aName": drafts[p.a].name, "bName": drafts[p.b].name, "score": p.score, "reasons": p.reasons,
                           "band": p.band, "status": status, "decidedBy": dec.get("decidedBy"), "decidedAt": dec.get("decidedAt"),
                           "updatedAt": now_s})
        seen_pairs.add(p.id)
    for pid, dec in team.decisions.items():  # keep decisions for pairs the matcher no longer proposes
        if pid in seen_pairs or dec.get("a") not in drafts or dec.get("b") not in drafts:
            continue
        candidates.append({"id": pid, "entityType": drafts[dec["a"]].entityType, "a": dec["a"], "b": dec["b"],
                           "aEntityId": key_to_id.get(dec["a"]), "bEntityId": key_to_id.get(dec["b"]),
                           "aName": drafts[dec["a"]].name, "bName": drafts[dec["b"]].name, "score": dec.get("score") or 0.0,
                           "reasons": ["decided by the team"], "band": "review", "status": dec["status"],
                           "decidedBy": dec.get("decidedBy"), "decidedAt": dec.get("decidedAt"), "updatedAt": now_s})

    providers, organizations, resources, flag_docs = [], [], [], []
    active_flag_ids = set()
    for eid, ds in members.items():
        et = entity_type[eid]
        cs = by_entity.get(eid, [])
        values, prov = resolve_fields(cs)
        doc = assemble(et, eid, values, prov)
        if et == "organization":
            doc["providerIds"] = sorted(org_providers.get(eid, set()))
        placeholder = any(d.isPlaceholder for d in ds)
        derived = next((x for x in ("listing", "manual", "seed", "affiliation") if any(d.derivedFrom == x for d in ds)), "listing")
        team_cs = [c for c in cs if c["sourceId"] == "team"]
        src_ids = sorted({d.sourceId for d in ds} | ({"team"} if team_cs else set()))
        state.first_seen.setdefault(eid, now_s)
        doc["record"] = {
            "sourceIds": src_ids, "firstSeen": state.first_seen[eid], "lastSeen": now_s,
            "lastSourceUpdate": max((d.observedAt or "" for d in ds), default="") or None,
            "lastVerified": max((c.get("observedAt") or "" for c in team_cs), default="") or None,
            "completeness": 0.0, "flags": [], "isPlaceholder": placeholder, "published": True,
            "reviewerNotes": values.get("record.reviewerNotes"), "derivedFrom": derived,
        }
        doc["listing"] = _consent(ds, placeholder)
        doc["record"]["completeness"] = _completeness(et, doc)
        has_contact = any((doc.get("contact") or {}).get(k) for k in ("phones", "emails", "website", "bookingUrl", "socials")) \
            or bool(doc.get("channels"))
        has_place = any(loc.get("locality") or loc.get("admin1") for loc in doc.get("locations", []))
        published = bool(doc["displayName"]) and (has_contact or has_place or bool(doc.get("sourceProfileUrls")))
        if derived == "affiliation":
            published = has_place or bool((doc.get("contact") or {}).get("phones"))
        if "record.published" in values:
            published = bool(values["record.published"])
        doc["record"]["published"] = published
        unparsed = [u for d in ds for u in d.unparsedPhones]
        flags = compute_flags(et, doc, conflicts=conflicts(cs, ("profession", "kind", "classification", "delivery", "mhpssLevel")),
                              open_pairs=open_by_entity.get(eid, 0), unparsed=unparsed, today=today)
        doc["record"]["flags"] = sorted(flags)
        model = {"provider": Provider, "organization": Organization, "resource": Resource}[et]
        doc = model.model_validate(doc).model_dump()
        {"provider": providers, "organization": organizations, "resource": resources}[et].append(doc)
        for code, detail in flags.items():
            fid = f"{eid}__{code}"
            prev = team.flags.get(fid) or {}
            active_flag_ids.add(fid)
            status = "wont_fix" if prev.get("status") == "wont_fix" else "open"
            flag_docs.append({"id": fid, "entityType": et, "entityId": eid, "entityName": doc["displayName"], "code": code,
                              "detail": detail, "status": status, "createdAt": prev.get("createdAt") or now_s,
                              "updatedAt": now_s, "resolvedBy": prev.get("resolvedBy") if status == "wont_fix" else None,
                              "resolvedAt": prev.get("resolvedAt") if status == "wont_fix" else None, "note": prev.get("note")})
    for fid, prev in team.flags.items():
        if fid not in active_flag_ids and prev.get("status") in ("open", "wont_fix"):
            flag_docs.append({**prev, "status": "resolved", "resolvedBy": "pipeline", "resolvedAt": now_s, "updatedAt": now_s})

    sources = []
    for sid, src in config.sources().items():
        fields = {k: src.get(k) for k in Source.model_fields if k in src}
        if fields.get("robotsCheckedAt") is not None:
            fields["robotsCheckedAt"] = str(fields["robotsCheckedAt"])
        sources.append(Source.model_validate(fields | {"id": sid}).model_dump())
    source_records = [{"id": d.key, "sourceId": d.sourceId, "entityType": d.entityType, "entityId": key_to_id[d.key],
                       "name": d.name, "url": d.url, "observedAt": d.observedAt, "fetchedAt": d.fetchedAt,
                       "derivedFrom": d.derivedFrom} for d in drafts_list]

    band_counts = Counter((c["entityType"], c["status"]) for c in candidates)
    stats = {
        "builtAt": now_s,
        "records": len(records),
        "drafts": Counter(d.entityType for d in drafts_list),
        "draftsBySource": Counter(d.sourceId for d in drafts_list),
        "entities": {"provider": len(providers), "organization": len(organizations), "resource": len(resources)},
        "published": {"provider": sum(p["record"]["published"] for p in providers),
                      "organization": sum(o["record"]["published"] for o in organizations),
                      "resource": sum(r["record"]["published"] for r in resources)},
        "placeholders": sum(p["record"]["isPlaceholder"] for p in providers),
        "pairs": {f"{et}:{st}": n for (et, st), n in band_counts.items()},
        "claims": len(claims),
        "teamClaims": len(tclaims),
        "orphanTeamClaims": len(orphans),
        "unmappedTerms": Counter(t for d in drafts_list for t in d.unmappedTerms),
        "autoMerges": [c for c in candidates if c["status"] == "auto"],
    }
    return BuildResult(providers, organizations, resources, claims, flag_docs, candidates, sources, source_records,
                       key_to_id, stats)


def save_snapshot(result: BuildResult, out_dir: Path) -> Path:
    out_dir.mkdir(parents=True, exist_ok=True)
    for name in ("providers", "organizations", "resources", "flags", "candidates", "sources"):
        (out_dir / f"{name}.json").write_text(json.dumps(getattr(result, name), ensure_ascii=False), encoding="utf-8", newline="\n")
    (out_dir / "stats.json").write_text(json.dumps(result.stats, ensure_ascii=False, default=str, indent=1), encoding="utf-8", newline="\n")
    return out_dir


def default_state_path(demo: bool = False) -> Path:
    return paths.STATE / ("xref_demo.json" if demo else "xref.json")


__all__ = ["BuildResult", "Pair", "State", "TeamData", "build", "load_records", "save_snapshot", "default_state_path"]

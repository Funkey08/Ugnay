"""Finds drafts that describe the same person or organization.

Providers are compared on given names, every surname a person may use, middle initials (a middle initial may
be the initial of a maiden surname), shared phones or emails, shared cities and affiliations, and profession.
Organizations are compared on normalized names, contacts and place. Every pair gets a score and a band:
"auto" pairs merge, "review" pairs go to the review console, the rest are ignored.
"""

from __future__ import annotations

import re

import hashlib
from collections import defaultdict
from dataclasses import dataclass, field
from itertools import combinations

from rapidfuzz import fuzz
from rapidfuzz.distance import JaroWinkler

from ugnay.drafts import COMMON_ORG_WORDS, Draft
from ugnay.normalize import names

REVIEW_THRESHOLD = 0.80
MAX_BLOCK = 400
COMPATIBLE_PROFESSIONS = [{"licensed_therapist", "counselor", "psychotherapist", "guidance_counselor", "social_worker"},
                          {"psychologist", "psychometrician"}]


@dataclass
class Pair:
    id: str
    entityType: str
    a: str
    b: str
    score: float
    band: str  # auto | review
    reasons: list[str] = field(default_factory=list)


def pair_id(entity_type: str, a: str, b: str) -> str:
    x, y = sorted((a, b))
    return hashlib.sha1(f"{entity_type}|{x}|{y}".encode()).hexdigest()[:20]


# ----------------------------------------------------------------------------- providers
@dataclass
class PersonFeatures:
    key: str
    source: str
    given: list[str]
    surnames: set[str]
    surname_initials: set[str]
    mi: str | None
    middle: str | None
    phones: set[str]
    emails: set[str]
    places: set[str]
    affs: set[str]
    profession: str | None
    credentials: set[str]
    given_alt: list[str] | None = None  # given plus middle, for "Surname, Given Second" rosters


def person_features(d: Draft) -> PersonFeatures | None:
    pn = d.pn
    if pn is None:
        return None
    given = names.given_tokens(pn)
    sur = names.surname_keys(pn)
    if not given or not sur:
        return None
    places = {(loc.get("locality") or {}).get("code") for loc in d.fields.get("locations", []) if loc.get("locality")}
    affs = {names.org_name_key(a["name"]) for a in d.fields.get("affiliationsRaw", [])}
    return PersonFeatures(
        key=d.key, source=d.sourceId, given=given, surnames=sur, surname_initials={s[0] for s in sur},
        mi=(pn.middle_initial or "").lower() or None, middle=names.norm_token(pn.middle) if pn.middle else None,
        phones=set(d.fields.get("contact.phones", [])), emails=set(d.fields.get("contact.emails", [])),
        places={p for p in places if p}, affs={a for a in affs if a},
        profession=d.fields.get("profession"), credentials={c.lower() for c in d.fields.get("credentials", [])},
        # In "Liwanag, Rosa Amihan" the last word may be a second given name rather than a middle name.
        given_alt=given + [names.norm_token(pn.middle)] if (pn.surname_first and pn.middle) else None,
    )


def _professions_conflict(a: str | None, b: str | None) -> bool:
    if not a or not b or a == b:
        return False
    return not any(a in grp and b in grp for grp in COMPATIBLE_PROFESSIONS)


def score_people(a: PersonFeatures, b: PersonFeatures) -> tuple[float, str | None, list[str]]:
    reasons: list[str] = []
    ga, gb = " ".join(a.given), " ".join(b.given)
    first_eq = a.given[0] == b.given[0]
    jw_given = JaroWinkler.normalized_similarity(ga, gb)
    subset = set(a.given) <= set(b.given) or set(b.given) <= set(a.given)
    overlap = bool(a.surnames & b.surnames)
    best_sur = 1.0 if overlap else max(JaroWinkler.normalized_similarity(x, y) for x in a.surnames for y in b.surnames)
    if best_sur < 0.93:
        return 0.0, None, []
    name_score = 0.45 * jw_given + 0.25 * (1.0 if first_eq else 0.0) + 0.30 * best_sur
    if subset and first_eq and overlap:
        name_score = max(name_score, 0.95)
    exact = a.given == b.given and overlap
    n_given = len(a.given)
    if not exact and overlap:
        for x, y in ((a.given_alt, b.given), (a.given, b.given_alt)):
            if x and y and x == y:
                exact, n_given = True, len(x)
                name_score = max(name_score, 0.97)
                break
    # A middle initial may be the initial of a maiden surname or of a second given name ("Maria C." for "Maria Clara").
    a_ok = a.surname_initials | {g[0] for g in a.given[1:]}
    b_ok = b.surname_initials | {g[0] for g in b.given[1:]}
    mi_ok_a = not a.mi or not b.mi or a.mi == b.mi or a.mi in b_ok or b.mi in a_ok
    mi_ok_b = not (a.middle and b.mi and b.mi != a.middle[0] and b.mi not in a_ok) and \
        not (b.middle and a.mi and a.mi != b.middle[0] and a.mi not in b_ok)
    mi_conflict = not (mi_ok_a and mi_ok_b)
    shared_contact = bool((a.phones & b.phones) or (a.emails & b.emails))
    same_place = bool(a.places & b.places)
    same_aff = bool(a.affs & b.affs)
    prof_conflict = _professions_conflict(a.profession, b.profession)
    score = name_score
    if exact:
        reasons.append("same given name and surname")
    elif subset and first_eq and overlap:
        reasons.append("one given name contains the other; shared surname")
    if shared_contact:
        score += 0.25
        reasons.append("shared phone or email")
    if same_place:
        score += 0.08
        reasons.append("same city")
    if same_aff:
        score += 0.08
        reasons.append("same clinic or hospital")
    if mi_conflict:
        score -= 0.30
        reasons.append("different middle initials")
    if prof_conflict:
        score -= 0.40
        reasons.append("different professions")
    score = round(min(score, 1.5), 3)
    # The same stated profession also corroborates: each professional roster is small (about 600 psychiatrists in the
    # Philippines), so two different psychiatrists with exactly the same full name are very rare.
    same_profession = bool(a.profession and a.profession == b.profession)
    corroborated = shared_contact or same_place or same_aff or same_profession or bool(a.credentials & b.credentials - {"md"})
    band = None
    if not mi_conflict and not prof_conflict:
        if shared_contact and name_score >= 0.80:
            band = "auto"
        elif exact and (n_given >= 2 or (a.mi and a.mi == b.mi) or corroborated):
            band = "auto"
        elif name_score >= 0.97 and corroborated:
            band = "auto"
    if band is None and score >= REVIEW_THRESHOLD:
        band = "review"
    return score, band, reasons


# ----------------------------------------------------------------------------- organizations
@dataclass
class OrgFeatures:
    key: str
    source: str
    name: str
    tokens: set[str]
    phones: set[str]
    emails: set[str]
    locality: str | None
    admin2: str | None
    derived: str


def org_features(d: Draft) -> OrgFeatures | None:
    key = names.org_name_key(d.name)
    if not key:
        return None
    locs = d.fields.get("locations", [])
    loc = next((x for x in locs if x.get("locality")), locs[0] if locs else None)
    return OrgFeatures(
        key=d.key, source=d.sourceId, name=key, tokens=set(key.split()),
        phones=set(d.fields.get("contact.phones", [])), emails=set(d.fields.get("contact.emails", [])),
        locality=((loc or {}).get("locality") or {}).get("code"), admin2=((loc or {}).get("admin2") or {}).get("code") or
        ((loc or {}).get("admin2") or {}).get("name"), derived=d.derivedFrom,
    )


def score_orgs(a: OrgFeatures, b: OrgFeatures) -> tuple[float, str | None, list[str]]:
    reasons: list[str] = []
    sort_ratio = fuzz.token_sort_ratio(a.name, b.name) / 100
    shared_contact = bool((a.phones & b.phones) or (a.emails & b.emails))
    place_conflict = bool(a.locality and b.locality and a.locality != b.locality) or \
        bool(not (a.locality and b.locality) and a.admin2 and b.admin2 and a.admin2 != b.admin2)
    same_place = bool(a.locality and a.locality == b.locality)
    score = sort_ratio
    if shared_contact:
        score += 0.2
        reasons.append("shared phone or email")
    if same_place:
        score += 0.05
        reasons.append("same city")
    if place_conflict:
        score -= 0.3
        reasons.append("different places")
    if sort_ratio >= 0.999:
        reasons.append("same name")
    elif sort_ratio >= 0.9:
        reasons.append("very similar names")
    score = round(min(score, 1.5), 3)
    band = None
    if shared_contact and sort_ratio >= 0.70 and not place_conflict:
        band = "auto"
    elif sort_ratio >= 0.96 and not place_conflict:
        band = "auto"
    elif score >= 0.85 and not place_conflict:
        band = "review"
    return score, band, reasons


# ----------------------------------------------------------------------------- driver
def _blocks(items: list, keys_of) -> dict[str, list[int]]:
    blocks: dict[str, list[int]] = defaultdict(list)
    for i, it in enumerate(items):
        for k in keys_of(it):
            blocks[k].append(i)
    return blocks


def find_pairs(drafts: list[Draft]) -> list[Pair]:
    pairs: dict[str, Pair] = {}

    people = [f for f in (person_features(d) for d in drafts if d.entityType == "provider") if f]
    pblocks = _blocks(people, lambda f: [f"s:{s}" for s in f.surnames if len(s) >= 3] + [f"p:{p}" for p in f.phones] +
                      [f"e:{e}" for e in f.emails])
    for members in pblocks.values():
        if len(members) < 2 or len(members) > MAX_BLOCK:
            continue
        for i, j in combinations(members, 2):
            a, b = people[i], people[j]
            pid = pair_id("provider", a.key, b.key)
            if pid in pairs:
                continue
            score, band, reasons = score_people(a, b)
            if band:
                pairs[pid] = Pair(pid, "provider", *sorted((a.key, b.key)), score=score, band=band, reasons=reasons)

    orgs = [f for f in (org_features(d) for d in drafts if d.entityType == "organization") if f]
    rare = lambda f: [f"t:{t}" for t in f.tokens if t not in COMMON_ORG_WORDS and len(t) >= 3]  # noqa: E731
    oblocks = _blocks(orgs, lambda f: rare(f) + [f"p:{p}" for p in f.phones] + [f"e:{e}" for e in f.emails])
    for members in oblocks.values():
        if len(members) < 2 or len(members) > MAX_BLOCK:
            continue
        for i, j in combinations(members, 2):
            a, b = orgs[i], orgs[j]
            pid = pair_id("organization", a.key, b.key)
            if pid in pairs:
                continue
            score, band, reasons = score_orgs(a, b)
            if band:
                pairs[pid] = Pair(pid, "organization", *sorted((a.key, b.key)), score=score, band=band, reasons=reasons)

    # Resources (hotlines, support groups): the same rules as organizations, with phones taken from their channels.
    res = [f for f in (resource_features(d) for d in drafts if d.entityType == "resource") if f]
    rblocks = _blocks(res, lambda f: rare(f) + [f"p:{p}" for p in f.phones])
    for members in rblocks.values():
        if len(members) < 2 or len(members) > MAX_BLOCK:
            continue
        for i, j in combinations(members, 2):
            a, b = res[i], res[j]
            pid = pair_id("resource", a.key, b.key)
            if pid in pairs:
                continue
            score, band, reasons = score_orgs(a, b)
            if band:
                pairs[pid] = Pair(pid, "resource", *sorted((a.key, b.key)), score=score, band=band, reasons=reasons)
    return list(pairs.values())


def resource_features(d: Draft) -> OrgFeatures | None:
    f = org_features(d)
    if f is None:
        return None
    for c in d.fields.get("channels", []) or []:
        if c.get("type") in ("call", "text") and c.get("value"):
            digits = re.sub(r"[^\d+]", "", str(c["value"]))
            if len(digits) >= 7:
                f.phones.add(digits)
    return f


class UnionFind:
    def __init__(self, keys) -> None:
        self.parent = {k: k for k in keys}

    def find(self, k: str) -> str:
        while self.parent[k] != k:
            self.parent[k] = self.parent[self.parent[k]]
            k = self.parent[k]
        return k

    def union(self, a: str, b: str) -> None:
        ra, rb = self.find(a), self.find(b)
        if ra != rb:
            self.parent[max(ra, rb)] = min(ra, rb)

    def groups(self) -> dict[str, list[str]]:
        out: dict[str, list[str]] = defaultdict(list)
        for k in self.parent:
            out[self.find(k)].append(k)
        return out


def cluster(drafts: list[Draft], pairs: list[Pair], decisions: dict[str, dict]) -> dict[str, list[str]]:
    """Group draft keys into entities.

    decisions maps pair id -> {"status": "merged" | "different", "a": key, "b": key} (choices made by the team).
    A team "merged" decision holds even if the matcher stops proposing that pair; "different" blocks that pair.
    """
    keys = {d.key for d in drafts}
    uf = UnionFind(sorted(keys))
    for p in pairs:
        status = (decisions.get(p.id) or {}).get("status")
        if status == "different":
            continue
        if p.band == "auto" or status == "merged":
            uf.union(p.a, p.b)
    for dec in decisions.values():
        if dec.get("status") == "merged" and dec.get("a") in keys and dec.get("b") in keys:
            uf.union(dec["a"], dec["b"])
    return uf.groups()

"""Collectors, matching and the full build, run offline against the synthetic fixtures."""

from __future__ import annotations

import json

import pytest

from ugnay import paths
from ugnay.adapters.pap import parse_certified
from ugnay.adapters.platforms import parse_saya
from ugnay.adapters.ppa import parse_affiliations
from ugnay.build import State, TeamData, build, load_records
from ugnay.collect import collect
from ugnay.drafts import normalize_record
from ugnay.match import find_pairs, person_features, score_people

FIXTURES = paths.FIXTURES / "raw"


@pytest.fixture(scope="module")
def demo_records(tmp_path_factory):
    out = tmp_path_factory.mktemp("records")
    collect(["ppa", "mentalhealthph", "pap", "breakyourstigma"], offline=True, raw_root=FIXTURES, out_dir=out, save=False,
            echo=lambda *_: None)
    return load_records(out)


@pytest.fixture(scope="module")
def demo_build(demo_records, tmp_path_factory):
    state = State(tmp_path_factory.mktemp("state") / "xref.json")
    return build(demo_records, TeamData(), state), state


# ----------------------------------------------------------------------------- parsers
def test_ppa_affiliations_split_on_br_and_semicolons():
    html = ("<p><strong>CLINIC AFFILIATIONS</strong></p><p>Example Clinic<br />\n1 Example St, Quezon City<br />\n0900 000 0101</p>"
            "<p><strong>HOSPITAL AFFILIATIONS</strong></p><p>First Hospital; Second Hospital<br />\n(02) 8000 0102</p>")
    affs = parse_affiliations(html)
    assert [(a["name"], a["role"]) for a in affs] == [("Example Clinic", "clinic"), ("First Hospital", "hospital"),
                                                      ("Second Hospital", "hospital")]
    assert affs[0]["addressText"] == "1 Example St, Quezon City"
    assert affs[0]["phones"] == ["0900 000 0101"]
    assert affs[1]["phones"] == ["(02) 8000 0102"] and affs[2]["phones"] == []


def test_ppa_affiliations_never_use_phones_emails_or_links_as_names():
    html = ("<p><strong>CLINIC AFFILIATIONS</strong></p>"
            "<p>Example Clinic<br />\n1 Example St, Quezon City</p>"
            "<p>0900 000 0101<br />\nclinic@example.org<br />\nhttps://booking.example.org/</p>"
            "<p>(02) 8000 0102</p>")
    affs = parse_affiliations(html)
    assert [a["name"] for a in affs] == ["Example Clinic"]
    assert affs[0]["phones"] == ["0900 000 0101", "(02) 8000 0102"]
    assert affs[0]["addressText"] == "1 Example St, Quezon City"


def test_pap_tables_keep_specialty_and_period():
    rows = parse_certified((FIXTURES / "pap" / "2026-01-15" / "certified.html").read_text(encoding="utf-8"))
    assert len(rows) == 7
    assert rows[0]["specialty"] == "CLINICAL PSYCHOLOGY" and rows[0]["period"] == "2024-2027"
    assert rows[-1]["period"] == "2018-2022"


def test_saya_structured_data():
    page = ('<script type="application/ld+json">{"@type":"ItemList","itemListElement":[{"@type":"ListItem","item":'
            '{"@type":"Person","name":"Sample Person, RPsy","url":"https://example.org/therapists/sample",'
            '"knowsAbout":["Anxiety and Depression"],"knowsLanguage":["English","Filipino","Bisaya"]}}]}</script>')
    people = parse_saya(page)
    assert people[0]["draft"]["languages"][2]["label"] == "Bisaya"


def test_collectors_parse_every_fixture(demo_records):
    by_source = {}
    for r in demo_records:
        by_source[r["sourceId"]] = by_source.get(r["sourceId"], 0) + 1
    assert by_source["ppa"] == 12
    assert by_source["mentalhealthph"] == 10
    assert by_source["pap"] == 7
    assert by_source["breakyourstigma"] == 7
    assert by_source["seed"] == 19  # 15 samples, 1 organization, 3 resources


def test_gated_sources_refuse_to_run(tmp_path):
    res = collect(["therapyroute", "saya"], offline=True, raw_root=FIXTURES, out_dir=tmp_path, save=False, echo=lambda *_: None)
    assert "terms" in res["therapyroute"].skipped and "terms" in res["saya"].skipped


# ----------------------------------------------------------------------------- matching
def _features(name, phone=None, city=None, profession="psychiatrist"):
    draft = {"name": name, "profession": profession, "phones": [phone] if phone else [],
             "addresses": [{"texts": [city]}] if city else []}
    rec = {"key": f"t:{name}", "sourceId": "ppa", "entityType": "provider", "url": None, "fetchedAt": "2026-01-01T00:00:00",
           "sourceModified": None, "draft": draft}
    return person_features(normalize_record(rec)[0])


def test_maiden_and_married_names_merge_only_with_corroboration():
    a = _features("Maria Clara R. Reyes-Santos", city="Makati City")
    b = _features("Maria C. Santos", city="Makati City")
    _, band, _ = score_people(a, b)
    assert band == "review"
    a2 = _features("Maria Clara R. Reyes-Santos", phone="(02) 8000 0110")
    b2 = _features("Maria C. Santos", phone="(02) 8000 0110")
    assert score_people(a2, b2)[1] == "auto"


def test_second_given_name_in_surname_first_rosters():
    a = _features("Liwanag-Ramos, Rosa Amihan")
    b = _features("Rosa Amihan Liwanag-Ramos, M. D.")
    assert score_people(a, b)[1] == "auto"


def test_line_breaks_inside_names_become_spaces():
    rec = {"key": "mentalhealthph:9", "sourceId": "mentalhealthph", "entityType": "organization", "url": None,
           "fetchedAt": "2026-01-01T00:00:00", "sourceModified": None,
           "draft": {"name": "Example Medical Center\nDepartment of Psychiatry "}}
    assert [d.name for d in normalize_record(rec)] == ["Example Medical Center Department of Psychiatry"]


def test_duplicate_hotlines_merge():
    def rec(key: str) -> dict:
        return {"key": key, "sourceId": "mentalhealthph", "entityType": "resource", "url": None, "fetchedAt": "2026-01-01T00:00:00",
                "sourceModified": None, "draft": {"name": "Example Hope Line", "phones": ["0900 000 0180"], "resourceKind": "crisis_line"}}
    drafts = [d for r in (rec("mentalhealthph:1"), rec("mentalhealthph:2")) for d in normalize_record(r)]
    assert [(p.entityType, p.band) for p in find_pairs(drafts)] == [("resource", "auto")]


def test_different_people_do_not_merge():
    a = _features("Juan S. Dela Cruz", city="Quezon City")
    b = _features("Juan M. Dela Cruz", city="Quezon City")
    assert score_people(a, b)[1] is None
    c = _features("Juan S. Dela Cruz", profession="psychiatrist")
    d = _features("Juan S. Dela Cruz", profession="psychologist")
    assert score_people(c, d)[1] is None


# ----------------------------------------------------------------------------- full build
def _by_name(entities, name):
    return next(e for e in entities if e["displayName"] == name)


def test_build_merges_duplicates_across_sources(demo_build):
    result, _ = demo_build
    real = [p for p in result.providers if not p["record"]["isPlaceholder"]]
    assert len(real) == 15
    juan = _by_name(result.providers, "Juan S. Dela Cruz")
    assert juan["record"]["sourceIds"] == ["breakyourstigma", "ppa"]
    assert {a["name"] for a in juan["affiliations"]} == {"Kalinaw Wellness Clinic", "Bayanihan General Hospital",
                                                        "Example Medical Center"}
    santos = _by_name(result.providers, "Maria Clara R. Reyes-Santos")
    assert santos["record"]["sourceIds"] == ["ppa"]  # merged with "Maria C. Santos" through the shared phone
    assert not any(p["displayName"] == "Maria C. Santos" for p in result.providers)
    assert len(result.organizations) == 9
    hospital = _by_name(result.organizations, "Bayanihan General Hospital")
    assert set(hospital["record"]["sourceIds"]) == {"breakyourstigma", "mentalhealthph", "ppa"}
    assert hospital["kind"] == "hospital" and hospital["mhpssLevel"] == 4
    kalinaw = _by_name(result.organizations, "Kalinaw Wellness Clinic")
    assert kalinaw["kind"] == "facility"  # the directory's stated kind beats the affiliation guess
    assert "CONFLICTING_VALUES" not in kalinaw["record"]["flags"]
    open_pairs = [c for c in result.candidates if c["status"] == "open"]
    assert [(c["aName"], c["bName"]) for c in open_pairs] == [("Paolo Ramos", "Paolo Gabriel D. Ramos")]


def test_build_locations_languages_and_flags(demo_build):
    result, _ = demo_build
    lim = _by_name(result.providers, "Teresa Q. Lim")
    assert lim["locations"][0]["admin2"]["name"] == "Pampanga"
    likely = {l["code"]: l["evidence"] for l in lim["languages"]}
    assert likely == {"eng": "inferred", "fil": "inferred", "pam": "inferred"}
    assert "LANGUAGE_UNVERIFIED" in lim["record"]["flags"]
    domingo = _by_name(result.providers, "Carmela T. Domingo")
    assert "MISSING_LOCATION" in domingo["record"]["flags"]
    lopez = _by_name(result.providers, "Bernadette S. Lopez")
    assert lopez["locations"][0]["country"]["code"] == "US" and lopez["languages"] == []
    sample = _by_name(result.providers, "Sample Therapist C")
    assert {l["code"] for l in sample["languages"]} == {"ilo", "tgl", "eng"}
    assert sample["listing"]["status"] == "sample" and "SAMPLE_LISTING" in sample["record"]["flags"]
    assert sample["locations"][0]["admin2"]["code"] == "06095"
    old = _by_name(result.organizations, "Lumang Klinika Center")
    assert "STALE" in old["record"]["flags"]


def test_every_collected_record_carries_consent_fields(demo_build):
    result, _ = demo_build
    for e in result.providers + result.organizations:
        if e["record"]["isPlaceholder"] or e["record"]["sourceIds"] == ["seed"]:
            continue
        assert e["listing"]["status"] == "unclaimed"
        assert e["listing"]["consentStatus"] == "not_obtained"
        assert "without the provider's consent" in e["listing"]["consentNote"]
        assert "UNCLAIMED_NO_CONSENT" in e["record"]["flags"]


def test_rebuild_keeps_ids_and_applies_team_work(demo_records, demo_build, tmp_path):
    result, state = demo_build
    ids = {p["displayName"]: p["id"] for p in result.providers}
    domingo = ids["Carmela T. Domingo"]
    paolo_pair = next(c for c in result.candidates if c["status"] == "open")
    lim = ids["Teresa Q. Lim"]
    team = TeamData(
        claims=[
            {"entityId": domingo, "field": "locations", "value": "Marikina City", "observedAt": "2026-02-01"},
            {"entityId": lim, "field": "languages", "value": "Kapampangan", "observedAt": "2026-02-01"},
            {"entityId": ids["Andres M. Aquino"], "field": "record.published", "value": False, "observedAt": "2026-02-01"},
        ],
        decisions={paolo_pair["id"]: {"status": "merged", "a": paolo_pair["a"], "b": paolo_pair["b"], "decidedBy": "t"}},
    )
    again = build(demo_records, team, state)
    ids2 = {p["displayName"]: p["id"] for p in again.providers}
    assert ids2["Juan S. Dela Cruz"] == ids["Juan S. Dela Cruz"]
    d = next(p for p in again.providers if p["id"] == domingo)
    assert d["locations"][0]["locality"]["name"] == "Marikina City"
    assert "MISSING_LOCATION" not in d["record"]["flags"]
    lim2 = next(p for p in again.providers if p["id"] == lim)
    pam = next(l for l in lim2["languages"] if l["code"] == "pam")
    assert pam["evidence"] == "verified" and "LANGUAGE_UNVERIFIED" not in lim2["record"]["flags"]
    assert not next(p for p in again.providers if p["id"] == ids["Andres M. Aquino"])["record"]["published"]
    assert sum(1 for p in again.providers if "Ramos" in p["displayName"]) == 1
    json.dumps(again.providers)  # everything is JSON-serializable for Firestore

"""Consistency checks for the configuration and seed files."""

from __future__ import annotations

import yaml

from ugnay import config, paths

VOCAB_FIELDS = {
    "specialties": "specialties",
    "concerns": "concerns",
    "populations": "populations",
    "approaches": "approaches",
    "formats": "formats",
    "kind": "org_kinds",
    "services": "services",
    "payment": "payment",
    "inclusivityTags": "inclusivity",
    "delivery": "delivery",
    "classification": "classification",
    "profession": "professions",
}


def _as_list(v):
    return v if isinstance(v, list) else [v]


def test_sources_have_required_keys():
    srcs = config.sources()
    for sid in ("ppa", "mentalhealthph", "pap", "breakyourstigma", "therapyroute", "saya", "team", "seed", "inference"):
        assert sid in srcs, sid
    # The two commercial platforms must ship disabled and gated on a terms review.
    for sid in ("therapyroute", "saya"):
        assert srcs[sid]["enabled"] is False
        assert srcs[sid]["requiresTermsReview"] is True
        assert srcs[sid]["termsReviewed"] is False
    assert srcs["manual_nowserving"]["neverFetch"] is True


def test_trust_lists_only_known_sources():
    known = set(config.sources())
    for group, order in config.trust().items():
        unknown = set(order) - known
        assert not unknown, f"{group}: {unknown}"


def test_taxonomy_mappings_use_known_codes():
    tax = config.taxonomy()
    for source, groups in tax["mappings"].items():
        for group, terms in groups.items():
            for term, target in terms.items():
                for field, codes in (target or {}).items():
                    if field == "entity":
                        continue
                    vocab = VOCAB_FIELDS.get(field)
                    assert vocab, f"{source}.{group}.{term}: unknown field {field}"
                    for code in _as_list(codes):
                        assert code in tax[vocab], f"{source}.{group}.{term}: {field}={code} not in {vocab}"
    for phrase, target in tax["keywords"].items():
        for field, codes in target.items():
            for code in _as_list(codes):
                assert code in tax[VOCAB_FIELDS[field]], f"keyword {phrase}: {code}"


def test_language_aliases_cover_codes():
    aliases = config.language_aliases()
    assert aliases["bisaya"]["code"] == "ceb"
    assert aliases["taglish"] == {"code": "tgl", "mix": ["tgl", "eng"]}
    assert aliases["fsl"]["code"] == "psp"
    assert aliases["asl"]["code"] == "ase"


def test_sample_providers_are_obviously_fake_and_counties_exist():
    data = yaml.safe_load((paths.SEEDS / "sample_providers.yaml").read_text(encoding="utf-8"))
    counties = {(c["state"], c["name"]) for c in config.us_geo()["counties"]}
    tax = config.taxonomy()
    assert len(data["providers"]) == 15
    for p in data["providers"]:
        assert p["displayName"].startswith("Sample "), p["displayName"]
        assert " 555 01" in p["phone"], p["phone"]
        loc = p["location"]
        assert (loc["state"], loc["county"]) in counties, loc
        assert p["profession"] in tax["professions"]
        for field in ("concerns", "populations", "specialties", "approaches", "formats"):
            for code in p.get(field, []):
                assert code in tax[VOCAB_FIELDS[field]], (p["key"], field, code)


def test_reference_files_have_expected_shape():
    ph = config.psgc()
    assert len(ph["regions"]) >= 17
    assert any(c["name"] == "Quezon City" for c in ph["cities"])
    us = config.us_geo()
    assert any(s["usps"] == "CA" and s["fips"] == "06" for s in us["states"])

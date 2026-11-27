"""Tests for name, contact, place and language normalization. All names here are fictional."""

from __future__ import annotations

import pytest

from ugnay.normalize import contact, names
from ugnay.normalize.geo import gazetteer
from ugnay.normalize.languages import infer_languages, parse_language_labels
from ugnay.normalize.taxonomy import map_keywords, map_terms


# ----------------------------------------------------------------------------- names
def test_surname_first_with_full_middle_name():
    pn = names.parse_person_name("Dela Cruz, Juan Santos")
    assert pn.surname == "Dela Cruz"
    assert pn.given == "Juan"
    assert pn.middle == "Santos" and pn.middle_initial == "S"
    assert pn.display() == "Juan S. Dela Cruz"
    assert names.surname_keys(pn) == {"delacruz"}


def test_given_first_with_credentials_and_hyphenated_surname():
    pn = names.parse_person_name("Dr. Maria Clara R. Reyes-Santos, MD, DPBP, FPPA")
    assert pn.given == "Maria Clara"
    assert pn.middle_initial == "R"
    assert pn.surname == "Reyes-Santos"
    assert pn.credentials == ["MD", "DPBP", "FPPA"]
    assert names.surname_keys(pn) == {"reyessantos", "reyes", "santos"}


def test_ma_is_maria_and_particles_join_the_surname():
    pn = names.parse_person_name("Ma. Teresa B. de los Reyes")
    assert pn.given == "Maria Teresa"
    assert pn.surname == "de los Reyes"
    assert pn.middle_initial == "B"


def test_trailing_credential_without_comma_and_spaced_hyphen():
    pn = names.parse_person_name("Ana Liza Bautista- Gomez M.D.")
    assert pn.surname == "Bautista-Gomez"
    assert pn.credentials == ["MD"]


@pytest.mark.parametrize("raw,display,suffix", [
    ("Juan Santos, M. D.", "Juan Santos", None),
    ("Pedro G. Ramos, Jr.", "Pedro G. Ramos Jr.", "Jr."),
    ("Pedro G. Ramos, Jr., M.D.", "Pedro G. Ramos Jr.", "Jr."),
    ("Ramos, Jr. Pedro G.", "Pedro G. Ramos Jr.", "Jr."),
    ("Ramos, III Pedro Garcia", "Pedro G. Ramos III", "III"),
    ("Lito Jason Reyes, MP, RPm, RPsy", "Lito Jason Reyes", None),
])
def test_spaced_credentials_and_suffixes_after_commas(raw, display, suffix):
    pn = names.parse_person_name(raw)
    assert pn.display() == display
    assert pn.suffix == suffix
    assert not pn.surname_first or pn.surname == "Ramos"


def test_org_name_key_ignores_noise():
    assert names.org_name_key("St. Example's Medical Center, Inc.") == names.org_name_key("Saint Examples Medical Center")


# ----------------------------------------------------------------------------- contact
@pytest.mark.parametrize(
    "raw,expected",
    [
        ("0917 555 0123", ["+639175550123"]),
        ("(046) 850 0000", ["+63468500000"]),
        ("8-9830000", ["+63289830000"]),
        ("+632 558-0000", ["+6325580000"]),
        ("0917 555 0123\n\n(046) 850 0000", ["+639175550123", "+63468500000"]),
    ],
)
def test_ph_phone_normalization(raw, expected):
    nums, _, _ = contact.normalize_phones(raw)
    assert nums == expected


def test_phone_extension_is_kept_as_note():
    nums, notes, _ = contact.normalize_phones("88888 999 loc 2149")
    assert nums == ["+63288888999"]
    assert notes == ["+63288888999 local 2149"]


def test_unreadable_phone_is_kept_raw():
    nums, _, unparsed = contact.normalize_phones("9881000 loc. 5119")
    assert nums == [] and unparsed == ["9881000"]


def test_emails_and_links():
    assert contact.normalize_emails("a@example.org\nB@Example.org") == ["a@example.org", "b@example.org"]
    site, socials = contact.split_links(["www.example.org", "https://www.facebook.com/example/"])
    assert site == "https://www.example.org"
    assert socials == ["https://www.facebook.com/example"]


# ----------------------------------------------------------------------------- places
def _names(loc):
    return tuple((loc.get(k) or {}).get("name") for k in ("admin1", "admin2", "locality", "sublocality"))


@pytest.mark.parametrize(
    "texts,expected",
    [
        (("Bacao II, Diversion Road, General Trias, Cavite, Philippines", "Cavite", "Region 4-A"),
         ("CALABARZON (Region IV-A)", "Cavite", "General Trias City", None)),
        (("Example Bldg, U. N. Avenue, Ermita", "Manila", "Metro Manila"), ("Metro Manila (NCR)", "Metro Manila", "Manila", "Ermita")),
        (("100 Quezon Avenue, Quezon City",), ("Metro Manila (NCR)", "Metro Manila", "Quezon City", None)),
        (("Greenhills, San Juan",), ("Metro Manila (NCR)", "Metro Manila", "San Juan City", None)),
        (("Lucena City, Quezon",), ("CALABARZON (Region IV-A)", "Quezon", "Lucena City", None)),
        (("Cebu",), ("Central Visayas (Region VII)", "Cebu", None, None)),
        (("Mt. Province",), ("Cordillera (CAR)", "Mountain Province", None, None)),
        (("Naga City",), ("Bicol Region (Region V)", "Camarines Sur", "Naga City", None)),
    ],
)
def test_address_resolution(texts, expected):
    loc = gazetteer().resolve(*texts)
    assert loc is not None
    assert _names(loc) == expected


def test_ambiguous_place_is_not_guessed():
    assert gazetteer().resolve("San Jose") is None


def test_abroad_and_us_locations():
    loc = gazetteer().resolve("Phoenix")
    assert loc["country"]["code"] == "US" and loc["admin1"]["code"] == "AZ"
    us = gazetteer().us_location("CA", "San Mateo County", "Daly City")
    assert us["admin2"] == {"code": "06081", "name": "San Mateo County"}


# ----------------------------------------------------------------------------- languages and vocabularies
def test_language_labels():
    entries = parse_language_labels("English, Tagalog, Bisaya, Taglish, Klingon", "stated_by_source", "saya")
    codes = [(e["code"], tuple(e["codeSwitching"])) for e in entries]
    assert codes == [("eng", ()), ("tgl", ()), ("ceb", ()), ("tgl", ("tgl", "eng")), ("und", ())]
    assert entries[-1]["label"] == "Klingon"


def test_language_inference_is_regional():
    g = gazetteer()
    pampanga = g.resolve("Angeles City, Pampanga")
    davao = g.resolve("Davao City")
    assert [c for c, _ in infer_languages([pampanga])] == ["eng", "fil", "pam"]
    assert [c for c, _ in infer_languages([davao])] == ["eng", "fil", "ceb"]
    us = g.us_location("CA", None, "Daly City")
    assert infer_languages([us]) == []


def test_term_and_keyword_mapping():
    unmapped: list[str] = []
    m = map_terms("mentalhealthph", "specialization", ["family-therapy", "not-a-term"], unmapped)
    assert m["specialties"] == ["family_therapy"] and m["populations"] == ["families"]
    assert unmapped == ["mentalhealthph.specialization:not-a-term"]
    k = map_keywords(["Anxiety and Depression", "Trauma and PTSD"])
    assert set(k["concerns"]) == {"anxiety", "sadness", "trauma"}

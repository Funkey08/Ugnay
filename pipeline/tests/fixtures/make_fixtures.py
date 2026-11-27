"""Generates the synthetic demo and test fixtures in pipeline/tests/fixtures/raw/.

Every person, clinic, phone number and email here is invented. The files mimic the structure of the real
sources (WordPress REST JSON, Directorist profile pages, Directories Pro JSON-LD, the PAP accordion tables) so the
real collectors can parse them offline. Phone numbers use the unallocated 0900 000 01xx and (02) 8000 01xx
patterns; emails use example.org.

Run: python pipeline/tests/fixtures/make_fixtures.py
"""

from __future__ import annotations

import json
from pathlib import Path

DAY = "2026-01-15"
ROOT = Path(__file__).resolve().parent / "raw"


def write(source: str, name: str, content) -> None:
    p = ROOT / source / DAY / name
    p.parent.mkdir(parents=True, exist_ok=True)
    text = content if isinstance(content, str) else json.dumps(content, indent=1, ensure_ascii=False)
    p.write_text(text + "\n", encoding="utf-8", newline="\n")


# ----------------------------------------------------------------------------- PPA
PPA_LOCATIONS = {101: "Quezon City", 102: "Makati City", 103: "Cebu City", 104: "Davao City", 105: "Baguio",
                 106: "Pampanga", 107: "Iloilo City", 108: "AZ", 109: "Phoenix", 110: "Laguna", 111: "Metro Manila"}
PPA_TAGS = {201: "Psychiatry", 202: "Child and Adolescent Psychiatry", 203: "Adult Psychiatry", 204: "Fellow"}
PPA_CATS = {301: "Fellow", 302: "Life Fellow", 303: "Diplomate", 304: "Associate", 305: "Regular"}


def ppa_content(clinics=(), hospitals=()):
    parts = []
    if clinics:
        parts.append("<p><strong>CLINIC AFFILIATIONS</strong></p>")
        for name, addr, phone in clinics:
            parts.append(f"<p>{name}<br />\n{addr}<br />\n{phone}</p>")
    if hospitals:
        parts.append("<p><strong>HOSPITAL AFFILIATIONS</strong></p>")
        for name, addr, phone in hospitals:
            lines = [name] + [x for x in (addr, phone) if x]
            parts.append("<p>" + "<br />\n".join(lines) + "</p>")
    return "\n".join(parts)


PPA = [
    # id, title, category, locations, tags, content, profile address, profile phone, modified
    (9001, "Dela Cruz, Juan Santos", 301, [101], [201],
     ppa_content([("Kalinaw Wellness Clinic", "12 Mabini Street, Barangay Example, Quezon City", "0900 000 0101")],
                 [("Bayanihan General Hospital; Example Medical Center", None, "(02) 8000 0102")]),
     "Kalinaw Wellness Clinic, Mabini Street, Quezon City", "09000000101", "2026-01-10T09:00:00"),
    (9002, "Maria Clara R. Reyes-Santos", 302, [102], [203],
     ppa_content([("Example Medical Center", "Suite 300, Ayala Avenue, Makati City", "(02) 8000 0110")]),
     None, "(02) 8000 0110", "2025-11-02T09:00:00"),
    (9003, "Maria C. Santos", 301, [102], [], "", None, "(02) 8000 0110", "2024-05-20T09:00:00"),
    (9004, "Ramon B. Villanueva", 303, [103], [201],
     ppa_content([("Sugbo Mind Clinic", "Osmena Boulevard, Cebu City", "(032) 000 0120")]),
     None, None, "2025-08-01T09:00:00"),
    (9005, "Ligaya P. Bautista", 301, [104], [202], "", "Southern Example Medical Center, J.P. Laurel Avenue, Davao City",
     "0900 000 0130", "2025-09-15T09:00:00"),
    (9006, "Andres M. Aquino", 304, [105], [], "", None, None, "2026-01-05T09:00:00"),
    (9007, "Teresa Q. Lim", 301, [106], [201], "", "Example Clinic, Angeles City, Pampanga", "0900 000 0140", "2025-10-10T09:00:00"),
    (9008, "Ramos, Paolo Gabriel Diaz", 305, [107], [], "", "Example Doctors Hospital, Iloilo City", "0900 000 0150",
     "2025-12-01T09:00:00"),
    (9009, "Bernadette S. Lopez", 301, [108, 109], [203], "", None, None, "2025-07-07T09:00:00"),
    (9010, "Carmela T. Domingo", 302, [], [], "", None, "0900 000 0160", "2025-06-30T09:00:00"),
    (9011, "Ramon B. Villanueva", 303, [103], [], "", None, "(032) 000 0120", "2023-02-01T09:00:00"),
    (9012, "Rafael V. Navarro", 301, [110], [], "", "Example Hospital, Santa Rosa, Laguna", "0900 000 0170", "2025-04-04T09:00:00"),
]


def ppa_profile(title, address, phone):
    blocks = []
    if address:
        blocks.append('<div class="directorist-single-info directorist-single-info-address"><div class="directorist-single-info__label">'
                      '<span class="directorist-single-info__label__text">Address</span></div>'
                      f'<div class="directorist-single-info__value">{address}</div></div>')
    if phone:
        blocks.append('<div class="directorist-single-info directorist-single-info-phone"><div class="directorist-single-info__label">'
                      '<span class="directorist-single-info__label__text">Phone</span></div>'
                      f'<div class="directorist-single-info__value"> <a href="tel:{phone}">{phone}</a> </div></div>')
    return (f"<!doctype html><html><head><title>{title} | Philippine Psychiatric Association</title></head><body>"
            '<section class="directorist-card"><header>Contact Details</header><div class="directorist-card__body">'
            + "".join(blocks) + "</div></section></body></html>")


def make_ppa():
    write("ppa", "api_at_biz_dir-location_p1.json", [{"id": k, "name": v} for k, v in PPA_LOCATIONS.items()])
    write("ppa", "api_at_biz_dir-tags_p1.json", [{"id": k, "name": v} for k, v in PPA_TAGS.items()])
    write("ppa", "api_at_biz_dir-category_p1.json", [{"id": k, "name": v} for k, v in PPA_CATS.items()])
    items = []
    for pid, title, cat, locs, tags, content, addr, phone, modified in PPA:
        slug = title.lower().replace(",", "").replace(".", "").replace(" ", "-")
        link = f"https://philippinepsychiatricassociation.org/psychiatrist/{slug}/"
        items.append({"id": pid, "slug": slug, "link": link, "title": {"rendered": title}, "modified": modified,
                      "content": {"rendered": content, "protected": False}, "at_biz_dir-location": locs,
                      "at_biz_dir-tags": tags, "at_biz_dir-category": [cat]})
        write("ppa", f"profile_{pid}.html", ppa_profile(title, addr, phone))
    write("ppa", "api_at_biz_dir_p1.json", items)


# ----------------------------------------------------------------------------- Directories Pro (MentalHealthPH, Break Your Stigma)
def local_business(name, phones=(), emails=(), url=None, same_as=None, street=None, locality=None, region=None, postal="",
                   description=""):
    lb = {"@context": "http://schema.org", "@type": "LocalBusiness", "name": name, "description": description,
          "telephone": "\n".join(phones), "email": "\n".join(emails), "address": {
              "@type": "PostalAddress", "addressCountry": "", "addressRegion": region or "", "addressLocality": locality or "",
              "postalCode": postal, "streetAddress": street or ""},
          "geo": {"@type": "GeoCoordinates", "latitude": 0, "longitude": 0}}
    if url:
        lb["url"] = url
    if same_as:
        lb["sameAs"] = same_as
    return (f"<!doctype html><html><head><title>{name}</title>"
            f'<script type="application/ld+json">{json.dumps(lb)}</script></head><body><h1>{name}</h1></body></html>')


MHPH = [
    # id, slug, name, classes, modified, lb kwargs
    (8001, "bayanihan-general-hospital", "Bayanihan General Hospital",
     ["listings_dir_cat-hospital", "listings_dct_classification-government", "listings_dct_services-consultation",
      "listings_dct_services-medication", "listings_dct_services-in-patient-admission", "listings_dct_payment-free",
      "listings_dct_payment-philhealth-accredited", "listings_dct_delivery-face-to-face",
      "listings_dct_mhpss-level-4-specialised-mental-health-care", "listings_dct_specialization-general-psychiatry"],
     "2025-10-01T08:00:00",
     dict(phones=["(02) 8000 0102"], street="1 Example Avenue, Diliman, Quezon City", locality="Quezon City", region="NCR")),
    (8002, "kalinaw-wellness-clinic", "Kalinaw Wellness Clinic",
     ["listings_dir_cat-facility", "listings_dct_classification-private", "listings_dct_services-counseling-therapy",
      "listings_dct_services-psychological-assessment", "listings_dct_payment-out-of-pocket", "listings_dct_delivery-hybrid",
      "listings_dct_tags-lgbtqia-affirmative", "listings_dct_specialization-cognitive-behavioral-therapy",
      "listings_dct_mhpss-level-3-psychological-support"],
     "2025-09-01T08:00:00",
     dict(phones=["0900 000 0101"], emails=["hello@kalinaw.example.org"], url="https://kalinaw.example.org",
          same_as="https://www.facebook.com/kalinaw.example", street="12 Mabini Street, Quezon City", locality="Quezon City",
          region="Metro Manila")),
    (8003, "kalinaw-wellness-clinic-2", "Kalinaw Wellness Clinic",
     ["listings_dir_cat-facility", "listings_dct_classification-private", "listings_dct_payment-out-of-pocket",
      "listings_dct_delivery-hybrid"], "2024-03-01T08:00:00",
     dict(phones=["0900 000 0101"], street="12 Mabini Street, Quezon City", locality="Quezon City", region="Metro Manila")),
    (8004, "hope-line-example", "Hope Line Example",
     ["listings_dir_cat-crisis-hotline", "listings_dct_classification-non-profit-organization", "listings_dct_payment-free",
      "listings_dct_delivery-online"], "2025-12-01T08:00:00",
     dict(phones=["0900 000 0180", "(02) 8000 0181"], url="https://hope.example.org", description="A 24/7 example crisis line.")),
    (8005, "samahan-support-circle", "Samahan Support Circle",
     ["listings_dir_cat-support-group", "listings_dct_payment-free", "listings_dct_delivery-online"], "2025-11-11T08:00:00",
     dict(same_as="https://www.facebook.com/samahan.example", description="A weekly online peer support circle.")),
    (8006, "sugbo-mind-clinic", "Sugbo Mind Clinic",
     ["listings_dir_cat-facility", "listings_dct_classification-private", "listings_dct_services-consultation",
      "listings_dct_services-medication", "listings_dct_payment-out-of-pocket", "listings_dct_delivery-face-to-face"],
     "2025-08-08T08:00:00",
     dict(phones=["(032) 000 0120"], street="Osmena Boulevard, Cebu City", locality="Cebu City", region="Region VII")),
    (8007, "tahanan-rural-health-unit", "Tahanan Rural Health Unit",
     ["listings_dir_cat-hospital", "listings_dct_classification-government", "listings_dct_services-consultation",
      "listings_dct_payment-free", "listings_dct_delivery-face-to-face", "listings_dct_tags-deaf-inclusive",
      "listings_dct_specialization-community-psychiatry-mh-gap-trained-facility"], "2025-05-05T08:00:00",
     dict(phones=["(065) 000 0190"], street="Example Street, Dipolog City, Zamboanga del Norte", locality="Dipolog City",
          region="Region 9 (Zamboanga Peninsula)")),
    (8008, "kapayapaan-online-counseling", "Kapayapaan Online Counseling",
     ["listings_dir_cat-online-services-telemental-health", "listings_dct_classification-private",
      "listings_dct_services-counseling-therapy", "listings_dct_payment-out-of-pocket", "listings_dct_delivery-online"],
     "2025-12-12T08:00:00", dict(emails=["care@kapayapaan.example.org"], url="https://kapayapaan.example.org")),
    (8009, "lumang-klinika-center", "Lumang Klinika Center",
     ["listings_dir_cat-facility", "listings_dct_classification-private", "listings_dct_services-consultation",
      "listings_dct_payment-out-of-pocket", "listings_dct_delivery-face-to-face"], "2023-01-10T08:00:00",
     dict(phones=["(02) 8000 0200"], street="Ortigas Center, Pasig City", locality="Pasig", region="NCR")),
    (8010, "example-medical-center", "Example Medical Center",
     ["listings_dir_cat-hospital", "listings_dct_classification-private", "listings_dct_services-consultation",
      "listings_dct_services-medication", "listings_dct_payment-out-of-pocket", "listings_dct_payment-hmo-accredited",
      "listings_dct_delivery-hybrid"], "2025-10-20T08:00:00",
     dict(phones=["(02) 8000 0110"], street="Ayala Avenue, Makati City", locality="Makati City", region="Metro Manila")),
]

BYS = [
    (7001, "juan-s-dela-cruz-m-d", "Juan S. Dela Cruz, M.D.",
     ["bys_director_dir_cat-psychiatrists-individual-practice", "bys_director_dir_tag-adults", "bys_director_loc_loc-quezon-city"],
     "2021-03-01T08:00:00", dict(phones=["0900 000 0101"], street="Kalinaw Wellness Clinic, Mabini Street", locality="Quezon City",
                                  region="Metro Manila")),
    (7002, "ligaya-bautista-md", "Ligaya Bautista, MD",
     ["bys_director_dir_cat-psychiatrists-individual-practice", "bys_director_dir_tag-child-and-adolescent",
      "bys_director_loc_loc-davao"], "2021-03-01T08:00:00",
     dict(street="J.P. Laurel Avenue", locality="Davao City", region="Davao Region")),
    (7003, "ana-liza-s-bautista", "Ana Liza S. Bautista",
     ["bys_director_dir_cat-psychologists-individual-practice", "bys_director_dir_tag-couples", "bys_director_loc_loc-pasig"],
     "2021-03-01T08:00:00", dict(emails=["ana.liza@example.org"], street="Ortigas, Pasig", locality="Pasig", region="Metro Manila")),
    (7004, "isip-at-puso-psychological-services", "Isip at Puso Psychological Services",
     ["bys_director_dir_cat-psychologists-groups", "bys_director_loc_loc-mandaluyong"], "2021-03-01T08:00:00",
     dict(phones=["(02) 8000 0210"], emails=["info@isipatpuso.example.org"], street="Shaw Boulevard, Mandaluyong",
          locality="Mandaluyong", region="Metro Manila")),
    (7005, "bayanihan-general-hospital", "Bayanihan General Hospital",
     ["bys_director_dir_cat-psychiatry-hospitals", "bys_director_loc_loc-quezon-city"], "2021-03-01T08:00:00",
     dict(phones=["(02) 8000 0102"], street="Example Avenue, Quezon City", locality="Quezon City", region="Metro Manila")),
    (7006, "ramon-villanueva", "Ramon Villanueva",
     ["bys_director_dir_cat-psychiatrists-individual-practice", "bys_director_loc_loc-cebu"], "2021-03-01T08:00:00",
     dict(street="Osmena Boulevard", locality="Cebu City", region="Central Visayas")),
    (7007, "paolo-ramos-md", "Paolo Ramos, MD",
     ["bys_director_dir_cat-psychiatrists-individual-practice", "bys_director_loc_loc-iloilo"], "2021-03-01T08:00:00",
     dict(street="Example Street", locality="Iloilo City", region="Western Visayas")),
]


def make_directories_pro(source, post_type, rows, base_url):
    items = []
    for lid, slug, name, classes, modified, kw in rows:
        link = f"{base_url}{slug}/"
        items.append({"id": lid, "slug": slug, "link": link, "title": {"rendered": name}, "modified": modified,
                      "class_list": [f"post-{lid}", post_type, f"type-{post_type}", "status-publish", "hentry"] + classes})
        write(source, f"listing_{lid}.html", local_business(name, **kw))
    write(source, f"api_{post_type}_p1.json", items)


# ----------------------------------------------------------------------------- PAP
PAP = [
    ("CLINICAL PSYCHOLOGY", [("YEAR: 2024\u20132027", [("Ana Liza S. Bautista", ""), ("Miguel A. Fernandez", ""),
                                                        ("Rosalinda C. Garcia", "rosa.garcia@example.org")])]),
    ("ASSESSMENT PSYCHOLOGY", [("YEAR: 2024\u20132027", [("Ana Liza Bautista", ""), ("Ana Liza Bautista", ""),
                                                          ("Josefina D. Cruz", "")])]),
    ("COUNSELING PSYCHOLOGY", [("YEAR: 2018-2022", [("Miguel A. Fernandez", "")])]),
]


def make_pap():
    parts = ['<!doctype html><html><body><span class="title section-title">LIST OF CERTIFIED SPECIALIST</span><ul uk-accordion>']
    for specialty, periods in PAP:
        parts.append(f'<li><a class="uk-accordion-title alert-secondary p-2" href="#">PAP CERTIFIED {specialty}</a>'
                     '<div class="uk-accordion-content"><ul uk-accordion>')
        for period, rows in periods:
            parts.append(f'<li><a class="uk-accordion-title alert-secondary p-2" href="#">{period}</a><div class="uk-accordion-content">'
                         '<table class="table"><thead><tr><th>No</th><th>Name</th><th>Email</th></tr></thead><tbody>')
            for i, (name, email) in enumerate(rows, 1):
                parts.append(f"<tr><td>{i}</td><td>{name}</td><td>{email}</td></tr>")
            parts.append("</tbody></table></div></li>")
        parts.append("</ul></div></li>")
    parts.append("</ul></body></html>")
    write("pap", "certified.html", "".join(parts))


if __name__ == "__main__":
    make_ppa()
    make_directories_pro("mentalhealthph", "listings_dir_ltg",
                         [(i, s, n, c, m, k) for i, s, n, c, m, k in MHPH], "https://mentalhealthph.org/directory/listing/")
    write("mentalhealthph", "api_philippine_m_dir_ltg_p1.json", [])
    make_directories_pro("breakyourstigma", "bys_director_dir_ltg", BYS, "https://www.breakyourstigma.com/directory/listing/")
    make_pap()
    print("fixtures written to", ROOT)

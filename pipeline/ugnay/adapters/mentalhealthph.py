"""MentalHealthPH directory: about 640 facilities, hospitals, hotlines and support groups.

If an export from MentalHealthPH is placed in data/imports/mentalhealthph/, it is used instead of the website
(see ugnay.adapters.manual)."""

from __future__ import annotations

import html

from ugnay import paths
from ugnay.adapters.base import SourceRecord
from ugnay.adapters.directories_pro import DirectoriesProAdapter, group_terms, mhpss_level, parse_local_business

RESOURCE_KINDS = {"crisis-hotline": "crisis_line", "support-group": "support_group"}


class MentalHealthPH(DirectoriesProAdapter):
    id = "mentalhealthph"
    API = "https://mentalhealthph.org/wp-json/wp/v2/"
    TYPES = ["listings_dir_ltg", "philippine_m_dir_ltg"]

    def collect(self):
        export = paths.IMPORTS / "mentalhealthph"
        if export.exists() and any(p.suffix.lower() in (".csv", ".json") for p in export.iterdir()):
            from ugnay.adapters.manual import read_mentalhealthph_export

            self.stats.skipped = "used the MentalHealthPH export in data/imports/mentalhealthph/ instead of the website"
            for rec in read_mentalhealthph_export(export):
                self.stats.discovered += 1
                self.stats.parsed += 1
                yield rec
            return
        yield from super().collect()

    def draft_from(self, item: dict, page: str, raw_path: str) -> SourceRecord | None:
        lb = parse_local_business(page)
        groups = group_terms(item.get("class_list", []))
        cats = groups.get("dir_cat", [])
        name = lb.get("name") or html.unescape(item.get("title", {}).get("rendered", "")).strip()
        if not name:
            return None
        resource_kind = next((RESOURCE_KINDS[c] for c in cats if c in RESOURCE_KINDS), None)
        draft = {
            **lb,
            "name": name,
            "terms": {
                "category": cats,
                "services": groups.get("dct_services", []),
                "specialization": groups.get("dct_specialization", []),
                "classification": groups.get("dct_classification", []),
                "payment": groups.get("dct_payment", []),
                "delivery": groups.get("dct_delivery", []),
                "tags": groups.get("dct_tags", []),
            },
            "mhpssLevel": mhpss_level(groups.get("dct_mhpss", [])),
            "regionHint": [t.replace("-", " ") for t in groups.get("loc_loc", [])],
            "derivedFrom": "listing",
        }
        if resource_kind:
            draft["resourceKind"] = resource_kind
            draft["country"] = "PH"
        return self.record(item["id"], "resource" if resource_kind else "organization", item.get("link"), page, [raw_path],
                           draft, source_modified=item.get("modified"))

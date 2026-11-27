"""Break Your Stigma directory: about 130 psychiatrists, psychologists, psychology groups and psychiatric hospitals."""

from __future__ import annotations

import html

from ugnay import config
from ugnay.adapters.base import SourceRecord
from ugnay.adapters.directories_pro import DirectoriesProAdapter, group_terms, parse_local_business


class BreakYourStigma(DirectoriesProAdapter):
    id = "breakyourstigma"
    API = "https://www.breakyourstigma.com/wp-json/wp/v2/"
    TYPES = ["bys_director_dir_ltg"]

    def draft_from(self, item: dict, page: str, raw_path: str) -> SourceRecord | None:
        lb = parse_local_business(page)
        groups = group_terms(item.get("class_list", []))
        cats = groups.get("dir_cat", [])
        mapping = config.taxonomy()["mappings"]["breakyourstigma"]["category"]
        target = next((mapping[c] for c in cats if c in mapping), {})
        entity = target.get("entity", "provider")
        name = lb.get("name") or html.unescape(item.get("title", {}).get("rendered", "")).strip()
        if not name:
            return None
        draft = {
            **lb,
            "name": name,
            "terms": {"category": cats, "tags": groups.get("dir_tag", [])},
            "regionHint": [t.replace("-", " ") for t in groups.get("loc_loc", [])],
            "derivedFrom": "listing",
        }
        if entity == "provider":
            draft["profession"] = target.get("profession")
        else:
            draft["kind"] = target.get("kind")
        return self.record(item["id"], entity, item.get("link"), page, [raw_path], draft, source_modified=item.get("modified"))

"""Maps each source's own terms onto the controlled vocabularies in config/taxonomy.yaml."""

from __future__ import annotations

from collections import defaultdict

from ugnay import config

MULTI_FIELDS = {"specialties", "concerns", "populations", "approaches", "formats", "services", "payment", "inclusivityTags"}
SINGLE_FIELDS = {"kind", "classification", "delivery", "profession", "entity"}


def _as_list(v) -> list:
    if v is None:
        return []
    return v if isinstance(v, list) else [v]


def empty() -> dict:
    return defaultdict(list)


def merge_into(acc: dict, target: dict) -> None:
    for field, codes in (target or {}).items():
        if field in SINGLE_FIELDS:
            if codes and not acc.get(field):
                acc[field] = codes
        else:
            lst = acc.setdefault(field, [])
            for c in _as_list(codes):
                if c not in lst:
                    lst.append(c)


def map_terms(source: str, group: str, terms: list[str], unmapped: list[str] | None = None) -> dict:
    """Map terms of one group (for example MentalHealthPH "services") to vocabulary fields."""
    table = (config.taxonomy().get("mappings", {}).get(source, {}) or {}).get(group, {}) or {}
    acc: dict = {}
    for t in terms:
        if t in table:
            merge_into(acc, table[t] or {})
        elif unmapped is not None:
            unmapped.append(f"{source}.{group}:{t}")
    return acc


def map_keywords(texts: list[str]) -> dict:
    """Map free-text phrases (specialties listed on platforms, manual imports) using keyword substrings."""
    kw = config.taxonomy().get("keywords", {})
    acc: dict = {}
    for text in texts:
        low = (text or "").lower()
        for phrase, target in kw.items():
            if phrase in low:
                merge_into(acc, target)
    return acc


def label(vocab: str, code: str, lang: str = "en") -> str:
    entry = config.taxonomy().get(vocab, {}).get(code)
    if not entry:
        return code
    return entry.get(lang) or entry.get("en") or code

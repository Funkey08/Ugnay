"""Loads the YAML configuration in config/ (cached)."""

from __future__ import annotations

import functools
import json
from typing import Any

import yaml

from ugnay import paths


def _yaml(name: str) -> Any:
    with open(paths.CONFIG / name, encoding="utf-8") as f:
        return yaml.safe_load(f)


@functools.lru_cache(maxsize=None)
def sources() -> dict[str, dict]:
    data = _yaml("sources.yaml")
    out = {}
    for s in data["sources"]:
        s.setdefault("enabled", True)
        s.setdefault("termsReviewed", False)
        s.setdefault("requiresTermsReview", False)
        s.setdefault("neverFetch", False)
        out[s["id"]] = s
    return out


@functools.lru_cache(maxsize=None)
def trust() -> dict[str, list[str]]:
    return _yaml("sources.yaml")["trust"]


@functools.lru_cache(maxsize=None)
def languages() -> dict[str, dict]:
    return {lang["code"]: lang for lang in _yaml("languages.yaml")["languages"]}


@functools.lru_cache(maxsize=None)
def language_aliases() -> dict[str, dict]:
    """Lowercase alias -> {"code", "mix"} (mix is the code-switching list, if any)."""
    data = _yaml("languages.yaml")
    out: dict[str, dict] = {}
    for lang in data["languages"]:
        for a in lang.get("aliases", []) + [lang["en"].lower(), lang["code"]]:
            out[a.lower()] = {"code": lang["code"], "mix": []}
    for cs in data.get("codeSwitching", []):
        for a in cs["aliases"]:
            out[a.lower()] = {"code": cs["code"], "mix": cs["mix"]}
    return out


@functools.lru_cache(maxsize=None)
def taxonomy() -> dict[str, Any]:
    return _yaml("taxonomy.yaml")


@functools.lru_cache(maxsize=None)
def language_inference() -> dict[str, Any]:
    return _yaml("language_inference.yaml")


@functools.lru_cache(maxsize=None)
def area_aliases() -> dict[str, Any]:
    return _yaml("area_aliases.yaml")


@functools.lru_cache(maxsize=None)
def psgc() -> dict[str, Any]:
    with open(paths.REFERENCE / "psgc_ph.json", encoding="utf-8") as f:
        return json.load(f)


@functools.lru_cache(maxsize=None)
def us_geo() -> dict[str, Any]:
    with open(paths.REFERENCE / "us_geo.json", encoding="utf-8") as f:
        return json.load(f)


def source_name(source_id: str) -> str:
    s = sources().get(source_id)
    return s["name"] if s else source_id

"""Filesystem locations. Everything is relative to the repository root."""

from __future__ import annotations

import os
from pathlib import Path


def _find_root() -> Path:
    env = os.environ.get("UGNAY_ROOT")
    if env:
        return Path(env).resolve()
    here = Path(__file__).resolve()
    for parent in here.parents:
        if (parent / "firebase.json").exists() and (parent / "config").is_dir():
            return parent
    raise RuntimeError("Could not find the repository root (looked for firebase.json and config/). Set UGNAY_ROOT.")


ROOT = _find_root()
CONFIG = ROOT / "config"
DATA = ROOT / "data"
RAW = DATA / "raw"
PROCESSED = DATA / "processed"
STATE = DATA / "state"
IMPORTS = DATA / "imports"
SEEDS = DATA / "seeds"
REFERENCE = DATA / "reference"
FIXTURES = ROOT / "pipeline" / "tests" / "fixtures"
REPORTS = ROOT / "reports"


def ensure_dirs() -> None:
    for d in (RAW, PROCESSED, STATE, IMPORTS, REPORTS):
        d.mkdir(parents=True, exist_ok=True)

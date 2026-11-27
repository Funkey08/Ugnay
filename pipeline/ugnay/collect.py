"""Runs source adapters and saves their records to data/processed/source_records/<source>.jsonl."""

from __future__ import annotations

import json
from dataclasses import asdict

from ugnay import paths
from ugnay.adapters import ADAPTERS
from ugnay.adapters.base import BlockedError, CollectStats, check_gates, now_iso, write_records
from ugnay.http import PoliteClient

STATS_FILE = "collect_stats.json"


def load_stats() -> dict:
    p = paths.PROCESSED / STATS_FILE
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}


def save_stats(stats: dict) -> None:
    paths.PROCESSED.mkdir(parents=True, exist_ok=True)
    (paths.PROCESSED / STATS_FILE).write_text(json.dumps(stats, indent=1), encoding="utf-8", newline="\n")


def collect(source_ids: list[str], limit: int | None = None, offline: bool = False, refresh: bool = False,
            echo=print, raw_root=None, out_dir=None, save=True) -> dict[str, CollectStats]:
    paths.ensure_dirs()
    results: dict[str, CollectStats] = {}
    all_stats = load_stats() if save else {}
    with PoliteClient() as client:
        for sid in source_ids:
            cls = ADAPTERS.get(sid)
            if cls is None:
                echo(f"{sid}: no collector (manual sources are read by `ugnay build`)")
                continue
            reason = check_gates(sid)
            if reason:
                st = CollectStats(sid, skipped=reason, finishedAt=now_iso())
                echo(f"{sid}: skipped, {reason}")
                results[sid] = st
                all_stats[sid] = asdict(st)
                continue
            try:
                adapter = cls(None if offline else client, limit=limit, offline=offline, refresh=refresh, raw_root=raw_root)
            except FileNotFoundError as e:
                echo(f"{sid}: {e}")
                continue
            echo(f"{sid}: collecting{' (offline)' if offline else ''}{f' (limit {limit})' if limit else ''} ...")
            records = []
            try:
                for rec in adapter.collect():
                    records.append(rec)
                    if len(records) % 50 == 0:
                        echo(f"  {sid}: {len(records)} records")
            except BlockedError as e:
                adapter.stats.skipped = str(e)
                echo(f"{sid}: blocked, {e}")
            adapter.stats.robots = {k: v for k, v in client.robots_log.items()}
            adapter.stats.finishedAt = now_iso()
            if records or not adapter.stats.skipped:
                path = write_records(sid, records, out_dir)
                echo(f"{sid}: {len(records)} records written to {path} "
                     f"(discovered {adapter.stats.discovered}, fetched {adapter.stats.fetched}, failed {adapter.stats.failed})")
            results[sid] = adapter.stats
            all_stats[sid] = asdict(adapter.stats) | {"limit": limit}
    if save:
        save_stats(all_stats)
    return results

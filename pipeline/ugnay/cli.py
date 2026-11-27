"""Command line: `ugnay --help` (or `python -m ugnay --help`)."""

from __future__ import annotations

import json
from pathlib import Path
from typing import List, Optional

import typer

from ugnay import paths

app = typer.Typer(add_completion=False, no_args_is_help=True,
                  help="Ugnay data pipeline: collect, build, report. Writes only to the Firebase emulator.")

ALL_COLLECTORS = ["pap", "breakyourstigma", "ppa", "mentalhealthph", "therapyroute", "saya"]
DEMO_RAW = paths.FIXTURES / "raw"
DEMO_RECORDS = paths.PROCESSED / "demo_records"


def _echo(msg: str) -> None:
    typer.echo(msg)


@app.command()
def collect(source: Optional[List[str]] = typer.Option(None, "--source", "-s", help="Source id; repeat for several."),
            all_sources: bool = typer.Option(False, "--all", help="Every enabled collector."),
            limit: Optional[int] = typer.Option(None, help="Only the first N listings per source (for test runs)."),
            offline: bool = typer.Option(False, help="Re-parse the latest saved raw pages without fetching."),
            refresh: bool = typer.Option(False, help="Fetch again even if today's raw page is saved.")) -> None:
    """Collect listings from public sources into data/processed/source_records/."""
    from ugnay.collect import collect as run

    ids = ALL_COLLECTORS if all_sources or not source else list(source)
    run(ids, limit=limit, offline=offline, refresh=refresh, echo=_echo)


def _run_build(no_firestore: bool, demo: bool, allow_real: bool, seeds_only: bool = False):
    from ugnay import store
    from ugnay.build import State, TeamData, build, default_state_path, load_records, save_snapshot
    from ugnay.report import write_report, write_vocab

    db = None
    team = TeamData()
    if not no_firestore:
        try:
            db = store.connect(allow_real)
        except store.EmulatorRequired as e:
            typer.secho(str(e), fg=typer.colors.RED)
            typer.echo("Or run with --no-firestore to build files only.")
            raise typer.Exit(2)
        team = store.read_team(db)
        typer.echo(f"Read team work from Firestore: {len(team.claims)} verified facts, "
                   f"{sum(1 for f in team.flags.values() if f.get('status') == 'wont_fix')} dismissed flags, "
                   f"{len(team.decisions)} match decisions.")
    if seeds_only:
        from ugnay.adapters.manual import read_seeds

        records = [r.__dict__ for r in read_seeds()]
    else:
        records = load_records(DEMO_RECORDS if demo else None)
    state = State(default_state_path(demo))
    result = build(records, team, state)
    snap = save_snapshot(result, paths.PROCESSED / ("build_demo" if demo else "build"))
    state.save()
    write_vocab()
    st = result.stats
    typer.echo(f"Built {st['entities']['provider']} providers ({st['placeholders']} samples), "
               f"{st['entities']['organization']} organizations, {st['entities']['resource']} resources, "
               f"{st['claims']} claims, {len(result.flags)} flags. Snapshot: {snap}")
    if db is not None:
        typer.echo("Writing to the Firestore emulator ...")
        store.write_build(db, result, echo=_echo)
    report = write_report(result, title_note=" (demo data)" if demo else "")
    typer.echo(f"Report: {report}")
    return result


@app.command()
def build(no_firestore: bool = typer.Option(False, "--no-firestore", help="Build files only; do not read or write Firestore."),
          demo: bool = typer.Option(False, help="Build from the synthetic demo records (see `ugnay demo`)."),
          allow_real_project: bool = typer.Option(False, "--allow-real-project", help="Never use without approval.")) -> None:
    """Normalize, match, resolve and flag everything collected, then write it to the Firestore emulator."""
    _run_build(no_firestore, demo, allow_real_project)


@app.command()
def seed(no_firestore: bool = typer.Option(False, "--no-firestore")) -> None:
    """Load only the seed files (resources, PMHA, sample US providers). Replaces the directory in the emulator."""
    _run_build(no_firestore, False, False, seeds_only=True)


@app.command()
def demo(no_firestore: bool = typer.Option(False, "--no-firestore")) -> None:
    """Build the synthetic demo dataset through the real collectors and pipeline (no network). Replaces the directory
    in the emulator; run `ugnay build` afterwards to bring back collected data."""
    from ugnay.collect import collect as run

    run(["ppa", "mentalhealthph", "pap", "breakyourstigma"], offline=True, echo=_echo, raw_root=DEMO_RAW,
        out_dir=DEMO_RECORDS, save=False)
    _run_build(no_firestore, True, False)


@app.command("run-all")
def run_all(limit: Optional[int] = typer.Option(None, help="Only the first N listings per source.")) -> None:
    """Collect from every enabled source, build, write to the emulator, and write the report."""
    from ugnay.collect import collect as run

    run(ALL_COLLECTORS, limit=limit, echo=_echo)
    _run_build(False, False, False)


@app.command()
def report(demo: bool = typer.Option(False)) -> None:
    """Rewrite reports/data_report.md from the last build snapshot."""
    from ugnay.report import write_report

    result = _load_snapshot(demo)
    typer.echo(f"Report: {write_report(result, title_note=' (demo data)' if demo else '')}")


@app.command()
def export(fmt: str = typer.Option("csv", "--format", help="csv or json"), demo: bool = typer.Option(False)) -> None:
    """Export the last build (CSV of providers, or JSON of everything published) into reports/."""
    from ugnay.report import export as run

    typer.echo(f"Exported: {run(_load_snapshot(demo), fmt)}")


@app.command()
def vocab() -> None:
    """Regenerate web/src/generated/vocab.json from config/."""
    from ugnay.report import write_vocab

    typer.echo(f"Wrote {write_vocab()}")


@app.command("make-reviewer")
def make_reviewer(email: str, password: str = typer.Option("ugnay-demo-123", help="Emulator-only password.")) -> None:
    """Create a reviewer account (custom claim reviewer: true) in the Auth emulator."""
    from ugnay import store

    try:
        uid = store.make_reviewer(email, password)
    except store.EmulatorRequired as e:
        typer.secho(str(e), fg=typer.colors.RED)
        raise typer.Exit(2)
    typer.echo(f"Reviewer ready: {email} (uid {uid}). Sign in at http://localhost:5173/review")


@app.command()
def status() -> None:
    """Show whether the emulators are reachable and how many documents each collection holds."""
    from ugnay import store

    for kind in ("firestore", "auth"):
        host = store.emulator_host(kind)
        typer.echo(f"{kind} emulator: {host or 'not configured'} ({'reachable' if store.reachable(host) else 'not reachable'})")
    try:
        db = store.connect()
        typer.echo(json.dumps(store.counts(db), indent=1))
    except store.EmulatorRequired as e:
        typer.echo(str(e))


@app.command()
def reference(download: bool = typer.Option(False, help="Download the inputs first."),
              src: Optional[Path] = typer.Option(None, help="Folder with the downloaded inputs.")) -> None:
    """Rebuild data/reference/ (PSGC and US county geography)."""
    from ugnay import reference as ref

    folder = src or (paths.PROCESSED / "reference_inputs")
    if download:
        ref.download(folder)
    ph, us = ref.write_reference(folder)
    typer.echo(f"Wrote {ph} and {us}")


def _load_snapshot(demo: bool):
    from ugnay.build import BuildResult

    d = paths.PROCESSED / ("build_demo" if demo else "build")
    if not (d / "stats.json").exists():
        typer.secho("No build snapshot yet. Run `ugnay build` first.", fg=typer.colors.RED)
        raise typer.Exit(2)
    load = lambda n: json.loads((d / f"{n}.json").read_text(encoding="utf-8"))  # noqa: E731
    return BuildResult(load("providers"), load("organizations"), load("resources"), [], load("flags"), load("candidates"),
                       load("sources"), [], {}, load("stats"))


if __name__ == "__main__":
    app()

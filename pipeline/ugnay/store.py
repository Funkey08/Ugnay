"""Firestore and Auth emulator access. The pipeline only ever talks to the Firebase emulator."""

from __future__ import annotations

import json
import os
import socket
from typing import Callable, Iterable

import httpx

from ugnay.build import BuildResult, TeamData
from ugnay.http import load_dotenv

BATCH = 450


class EmulatorRequired(RuntimeError):
    pass


def project_id() -> str:
    load_dotenv()
    return os.environ.get("UGNAY_PROJECT_ID", "demo-ugnay")


def emulator_host(kind: str = "firestore") -> str | None:
    load_dotenv()
    if kind == "firestore":
        return os.environ.get("FIRESTORE_EMULATOR_HOST") or None
    return os.environ.get("FIREBASE_AUTH_EMULATOR_HOST") or None


def reachable(host: str | None) -> bool:
    if not host:
        return False
    h, _, p = host.rpartition(":")
    try:
        with socket.create_connection((h or "127.0.0.1", int(p)), timeout=2):
            return True
    except OSError:
        return False


def connect(allow_real: bool = False):
    """Return a Firestore client bound to the emulator. Refuses to touch a real project unless allow_real."""
    from google.auth.credentials import AnonymousCredentials
    from google.cloud import firestore

    host = emulator_host("firestore")
    pid = project_id()
    if not allow_real:
        if not host:
            raise EmulatorRequired("FIRESTORE_EMULATOR_HOST is not set. Start the emulators (npm run emulators) and set it, "
                                   "for example in .env: FIRESTORE_EMULATOR_HOST=127.0.0.1:8080")
        if not pid.startswith("demo-"):
            raise EmulatorRequired(f"Project {pid!r} is not a demo- project. Refusing to write without --allow-real-project.")
        if not reachable(host):
            raise EmulatorRequired(f"The Firestore emulator is not reachable at {host}. Start it with: npm run emulators")
    return firestore.Client(project=pid, credentials=AnonymousCredentials())


# ----------------------------------------------------------------------------- reading team work
def read_team(db) -> TeamData:
    from google.cloud.firestore_v1.base_query import FieldFilter

    claims = [d.to_dict() | {"_docId": d.id} for d in
              db.collection("claims").where(filter=FieldFilter("sourceId", "==", "team")).stream()]
    flags = {d.id: d.to_dict() for d in db.collection("flags").stream()}
    decisions = {}
    for d in db.collection("matchCandidates").stream():
        x = d.to_dict()
        if x.get("decidedBy") and x.get("status") in ("merged", "different"):
            decisions[d.id] = {"status": x["status"], "a": x.get("a"), "b": x.get("b"), "decidedBy": x.get("decidedBy"),
                               "decidedAt": x.get("decidedAt"), "score": x.get("score")}
    return TeamData(claims=claims, flags=flags, decisions=decisions)


# ----------------------------------------------------------------------------- writing a build
def _commit_all(db, ops: Iterable[tuple[str, object, dict | None]], echo: Callable[[str], None] | None = None) -> int:
    batch = db.batch()
    n = 0
    total = 0
    for kind, ref, data in ops:
        if kind == "set":
            batch.set(ref, data)
        else:
            batch.delete(ref)
        n += 1
        total += 1
        if n >= BATCH:
            batch.commit()
            batch = db.batch()
            n = 0
    if n:
        batch.commit()
    return total


def _replace(db, coll: str, docs: list[dict], keep: Callable[[dict], bool] | None = None,
             fields: list[str] | None = None) -> tuple[int, int]:
    col = db.collection(coll)
    existing = {d.id: (d.to_dict() or {}) for d in col.select(fields or []).stream()}
    new_ids = {d["id"] for d in docs}
    stale = [i for i, data in existing.items() if i not in new_ids and not (keep and keep(data))]
    ops = [("delete", col.document(i), None) for i in stale]
    ops += [("set", col.document(d["id"]), d) for d in docs]
    _commit_all(db, ops)
    return len(docs), len(stale)


def write_build(db, result: BuildResult, echo: Callable[[str], None] = print) -> dict[str, tuple[int, int]]:
    out = {}
    out["providers"] = _replace(db, "providers", result.providers)
    out["organizations"] = _replace(db, "organizations", result.organizations)
    out["resources"] = _replace(db, "resources", result.resources)
    out["sources"] = _replace(db, "sources", result.sources)
    out["sourceRecords"] = _replace(db, "sourceRecords", result.sourceRecords)
    pipeline_claims = [c for c in result.claims if c["sourceId"] != "team"]
    out["claims"] = _replace(db, "claims", pipeline_claims, keep=lambda d: d.get("sourceId") == "team", fields=["sourceId"])
    out["flags"] = _replace(db, "flags", result.flags)
    out["matchCandidates"] = _replace(db, "matchCandidates", result.candidates,
                                      keep=lambda d: bool(d.get("decidedBy")), fields=["decidedBy"])
    xref_docs = [{"id": k.replace("/", "_"), "key": k, "entityId": v} for k, v in result.xref.items()]
    out["xref"] = _replace(db, "xref", xref_docs)
    summary = {k: v for k, v in result.stats.items() if k in ("builtAt", "records", "entities", "published", "placeholders",
                                                              "pairs", "claims", "teamClaims", "orphanTeamClaims")}
    db.collection("meta").document("build").set(json.loads(json.dumps(summary, default=str)))
    db.collection("pipelineRuns").document(result.stats["builtAt"].replace(":", "-")).set(json.loads(json.dumps(summary, default=str)))
    for coll, (n, deleted) in out.items():
        echo(f"  {coll}: {n} written, {deleted} stale removed")
    return out


def counts(db) -> dict[str, int]:
    out = {}
    for coll in ("providers", "organizations", "resources", "claims", "flags", "matchCandidates", "feedback"):
        try:
            out[coll] = int(db.collection(coll).count().get()[0][0].value)
        except Exception:  # count() aggregation may be unavailable on old emulators
            out[coll] = sum(1 for _ in db.collection(coll).select([]).stream())
    return out


# ----------------------------------------------------------------------------- Auth emulator
def make_reviewer(email: str, password: str) -> str:
    """Create (or update) a reviewer account in the Auth emulator with the custom claim reviewer: true."""
    host = emulator_host("auth") or "127.0.0.1:9099"
    if not reachable(host):
        raise EmulatorRequired(f"The Auth emulator is not reachable at {host}. Start it with: npm run emulators")
    base = f"http://{host}/identitytoolkit.googleapis.com/v1/projects/{project_id()}"
    headers = {"Authorization": "Bearer owner"}
    with httpx.Client(timeout=20, headers=headers) as c:
        r = c.post(f"{base}/accounts:lookup", json={"email": [email]})
        users = (r.json() or {}).get("users", []) if r.status_code == 200 else []
        if users:
            uid = users[0]["localId"]
        else:
            r = c.post(f"{base}/accounts", json={"email": email, "password": password, "emailVerified": True})
            r.raise_for_status()
            uid = r.json()["localId"]
        r = c.post(f"{base}/accounts:update", json={"localId": uid, "password": password, "emailVerified": True,
                                                    "customAttributes": json.dumps({"reviewer": True})})
        r.raise_for_status()
    return uid

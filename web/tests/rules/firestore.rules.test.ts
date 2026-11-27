// Security rules tests. They need the Firestore emulator running (npm run emulators, from the repository root),
// and use their own project ID so they never touch the demo-ugnay data.
import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { deleteApp, initializeApp, type FirebaseApp } from "firebase/app";
import {
  addDoc,
  collection,
  connectFirestoreEmulator,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Firestore,
} from "firebase/firestore";

const PROJECT = "demo-ugnay-rules";
const HOST = process.env.FIRESTORE_EMULATOR_HOST ?? "127.0.0.1:8080";
const RULES = readFileSync(new URL("../../../firestore.rules", import.meta.url), "utf8");
const OPEN_RULES = "rules_version = '2'; service cloud.firestore { match /databases/{d}/documents { match /{x=**} { allow read, write: if true; } } }";

async function loadRules(content: string) {
  const r = await fetch(`http://${HOST}/emulator/v1/projects/${PROJECT}:securityRules`, {
    method: "PUT",
    body: JSON.stringify({ rules: { files: [{ name: "firestore.rules", content }] } }),
  });
  if (!r.ok) throw new Error(`Could not load rules: ${r.status} ${await r.text()}`);
}

const apps: FirebaseApp[] = [];
function client(name: string, token?: { sub: string; reviewer?: boolean; email?: string }): Firestore {
  const app = initializeApp({ projectId: PROJECT, apiKey: "demo-api-key" }, `${name}-${Date.now()}`);
  apps.push(app);
  const db = getFirestore(app);
  const [h, p] = HOST.split(":");
  connectFirestoreEmulator(db, h, Number(p), token ? { mockUserToken: { ...token, user_id: token.sub } } : undefined);
  return db;
}

const denied = (p: Promise<unknown>) => expect(p).rejects.toMatchObject({ code: "permission-denied" });

let anon: Firestore;
let user: Firestore;
let reviewer: Firestore;

const published = { displayName: "Published Person", record: { published: true, sourceIds: ["ppa"] } };
const hidden = { displayName: "Hidden Person", record: { published: false, sourceIds: ["ppa"] } };

beforeAll(async () => {
  try {
    await fetch(`http://${HOST}/`);
  } catch {
    throw new Error(`The Firestore emulator is not running at ${HOST}. Start it with: npm run emulators (from the repository root).`);
  }
  await fetch(`http://${HOST}/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: "DELETE" });
  await loadRules(OPEN_RULES);
  const seed = client("seed");
  await setDoc(doc(seed, "providers", "p_aaaaaaaaaa"), published);
  await setDoc(doc(seed, "providers", "p_bbbbbbbbbb"), hidden);
  await setDoc(doc(seed, "organizations", "o_aaaaaaaaaa"), published);
  await setDoc(doc(seed, "resources", "r_aaaaaaaaaa"), published);
  await setDoc(doc(seed, "sources", "ppa"), { name: "PPA", url: "https://example.org", kind: "directory" });
  await setDoc(doc(seed, "meta", "build"), { builtAt: "2026-11-27" });
  await setDoc(doc(seed, "claims", "c1"), { entityId: "p_aaaaaaaaaa", field: "languages", value: "Tagalog", sourceId: "ppa" });
  await setDoc(doc(seed, "claims", "t1"), { entityId: "p_aaaaaaaaaa", field: "languages", value: "Tagalog", sourceId: "team", active: true });
  await setDoc(doc(seed, "flags", "f1"), { entityId: "p_aaaaaaaaaa", code: "MISSING_LOCATION", status: "open", resolvedBy: null });
  await setDoc(doc(seed, "matchCandidates", "m1"), { a: "x", b: "y", status: "open", score: 0.9, decidedBy: null });
  for (const c of ["xref", "sourceRecords", "pipelineRuns", "mergeLog"]) await setDoc(doc(seed, c, "x1"), { any: 1 });
  await loadRules(RULES);
  anon = client("anon");
  user = client("user", { sub: "user1", email: "someone@example.org" });
  reviewer = client("reviewer", { sub: "rev1", reviewer: true });
});

afterAll(async () => {
  await Promise.all(apps.map((a) => deleteApp(a)));
});

describe("public directory", () => {
  it("anyone reads published records", async () => {
    expect((await getDoc(doc(anon, "providers", "p_aaaaaaaaaa"))).data()?.displayName).toBe("Published Person");
    await getDoc(doc(anon, "organizations", "o_aaaaaaaaaa"));
    await getDoc(doc(anon, "resources", "r_aaaaaaaaaa"));
  });

  it("nobody but reviewers reads unpublished records", async () => {
    await denied(getDoc(doc(anon, "providers", "p_bbbbbbbbbb")));
    await denied(getDoc(doc(user, "providers", "p_bbbbbbbbbb")));
    expect((await getDoc(doc(reviewer, "providers", "p_bbbbbbbbbb"))).exists()).toBe(true);
  });

  it("public queries must ask for published records only", async () => {
    const ok = await getDocs(query(collection(anon, "providers"), where("record.published", "==", true)));
    expect(ok.size).toBe(1);
    await denied(getDocs(collection(anon, "providers")));
    expect((await getDocs(collection(reviewer, "providers"))).size).toBe(2);
  });

  it("nobody writes directory records from the browser, not even reviewers", async () => {
    await denied(setDoc(doc(anon, "providers", "p_cccccccccc"), published));
    await denied(updateDoc(doc(reviewer, "providers", "p_aaaaaaaaaa"), { displayName: "Changed" }));
  });

  it("anyone reads the source registry and build totals", async () => {
    expect((await getDoc(doc(anon, "sources", "ppa"))).exists()).toBe(true);
    expect((await getDoc(doc(anon, "meta", "build"))).exists()).toBe(true);
    await denied(setDoc(doc(reviewer, "sources", "x"), { name: "x" }));
  });
});

describe("team-only collections", () => {
  const team = ["claims", "flags", "matchCandidates", "mergeLog", "xref", "sourceRecords", "pipelineRuns"];
  it("are closed to the public and to signed-in non-reviewers", async () => {
    for (const c of team) {
      await denied(getDocs(collection(anon, c)));
      await denied(getDocs(collection(user, c)));
    }
  });

  it("are readable by reviewers", async () => {
    for (const c of team) expect((await getDocs(collection(reviewer, c))).size).toBeGreaterThan(0);
  });
});

describe("feedback", () => {
  const ok = () => ({ entityId: "p_aaaaaaaaaa", listingWorked: true, spokeMyLanguage: null, createdAt: serverTimestamp() });

  it("anyone can leave feedback with the fixed shape", async () => {
    await addDoc(collection(anon, "feedback"), ok());
  });

  it("rejects extra fields, wrong types, client timestamps and empty answers", async () => {
    await denied(addDoc(collection(anon, "feedback"), { ...ok(), email: "someone@example.org" }));
    await denied(addDoc(collection(anon, "feedback"), { ...ok(), listingWorked: "yes" }));
    await denied(addDoc(collection(anon, "feedback"), { ...ok(), createdAt: Timestamp.fromDate(new Date("2020-01-01")) }));
    await denied(addDoc(collection(anon, "feedback"), { ...ok(), listingWorked: null, spokeMyLanguage: null }));
    await denied(addDoc(collection(anon, "feedback"), { ...ok(), entityId: "../providers/x" }));
  });

  it("only reviewers read feedback, and nobody edits it", async () => {
    await denied(getDocs(collection(anon, "feedback")));
    const snap = await getDocs(collection(reviewer, "feedback"));
    expect(snap.size).toBeGreaterThan(0);
    await denied(updateDoc(doc(reviewer, "feedback", snap.docs[0].id), { listingWorked: false }));
  });
});

describe("reviewer writes", () => {
  const claim = (over: Record<string, unknown> = {}) => ({
    entityType: "provider",
    entityId: "p_aaaaaaaaaa",
    field: "languages",
    value: { code: "ilo", label: "Ilocano" },
    sourceId: "team",
    evidence: "verified",
    active: true,
    createdBy: "rev1",
    observedAt: "2026-11-27",
    ...over,
  });

  it("reviewers add verified team claims", async () => {
    await addDoc(collection(reviewer, "claims"), claim());
  });

  it("claims must be team claims, by the signed-in reviewer, on an allowed field", async () => {
    await denied(addDoc(collection(reviewer, "claims"), claim({ sourceId: "ppa" })));
    await denied(addDoc(collection(reviewer, "claims"), claim({ evidence: "inferred" })));
    await denied(addDoc(collection(reviewer, "claims"), claim({ createdBy: "someone-else" })));
    await denied(addDoc(collection(reviewer, "claims"), claim({ field: "listing.consentStatus" })));
    await denied(addDoc(collection(user, "claims"), claim({ createdBy: "user1" })));
  });

  it("reviewers can withdraw team claims but not edit source claims", async () => {
    await updateDoc(doc(reviewer, "claims", "t1"), { active: false, withdrawnBy: "rev1", withdrawnAt: "2026-11-27", withdrawnReason: null });
    await denied(updateDoc(doc(reviewer, "claims", "t1"), { value: "Ilocano" }));
    await denied(updateDoc(doc(reviewer, "claims", "c1"), { active: false, withdrawnBy: "rev1", withdrawnAt: "x", withdrawnReason: null }));
  });

  it("reviewers change a flag's status and nothing else", async () => {
    await updateDoc(doc(reviewer, "flags", "f1"), { status: "wont_fix", resolvedBy: "rev1", resolvedAt: "2026-11-27", note: "ok", updatedAt: "2026-11-27" });
    await denied(updateDoc(doc(reviewer, "flags", "f1"), { code: "STALE" }));
    await denied(updateDoc(doc(reviewer, "flags", "f1"), { status: "deleted" }));
    await denied(updateDoc(doc(user, "flags", "f1"), { status: "open", resolvedBy: null }));
  });

  it("reviewers decide match candidates and log them", async () => {
    await updateDoc(doc(reviewer, "matchCandidates", "m1"), { status: "merged", decidedBy: "rev1", decidedAt: "2026-11-27", note: null });
    await denied(updateDoc(doc(reviewer, "matchCandidates", "m1"), { status: "auto", decidedBy: "rev1" }));
    await denied(updateDoc(doc(reviewer, "matchCandidates", "m1"), { status: "different", decidedBy: "someone-else" }));
    await addDoc(collection(reviewer, "mergeLog"), { action: "merge", candidateId: "m1", by: "rev1", at: "2026-11-27" });
    await denied(addDoc(collection(reviewer, "mergeLog"), { action: "merge", candidateId: "m1", by: "someone-else", at: "x" }));
  });
});

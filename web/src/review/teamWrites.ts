// Every write the review console makes. The pipeline turns these into published records on the next build.
import { addDoc, collection, doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "../firebase";
import type { EntityType } from "../types";

export const TEAM_FIELDS = [
  "languages",
  "locations",
  "contact.phones",
  "contact.emails",
  "contact.website",
  "contact.bookingUrl",
  "profession",
  "acceptingNewClients",
  "onlineOnly",
  "formats",
  "record.published",
  "record.reviewerNotes",
] as const;
export type TeamField = (typeof TEAM_FIELDS)[number];

export const METHODS = ["phone call", "email", "website", "in person", "other"] as const;

export function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function addTeamClaim(opts: {
  uid: string;
  entityType: EntityType;
  entityId: string;
  field: TeamField;
  value: unknown;
  method: string;
  note: string;
}): Promise<string> {
  const ref = await addDoc(collection(db, "claims"), {
    entityType: opts.entityType,
    entityId: opts.entityId,
    field: opts.field,
    value: opts.value,
    sourceId: "team",
    sourceRecordId: null,
    evidence: "verified",
    observedAt: today(),
    extractor: `reviewer:${opts.uid}`,
    method: opts.method,
    note: opts.note || null,
    active: true,
    createdBy: opts.uid,
    createdAt: serverTimestamp(),
  });
  return ref.id;
}

export async function withdrawClaim(uid: string, claimId: string, reason: string): Promise<void> {
  await updateDoc(doc(db, "claims", claimId), {
    active: false,
    withdrawnBy: uid,
    withdrawnAt: new Date().toISOString(),
    withdrawnReason: reason || null,
  });
}

export async function setFlagStatus(uid: string, flagId: string, status: "open" | "resolved" | "wont_fix", note: string): Promise<void> {
  await updateDoc(doc(db, "flags", flagId), {
    status,
    resolvedBy: status === "open" ? null : uid,
    resolvedAt: status === "open" ? null : new Date().toISOString(),
    note: note || null,
    updatedAt: new Date().toISOString(),
  });
}

export async function decidePair(
  uid: string,
  cand: { id: string; a: string; b: string; aName: string; bName: string; score: number },
  status: "merged" | "different" | "open",
  action: "merge" | "different" | "undo",
  note: string,
): Promise<void> {
  const at = new Date().toISOString();
  await updateDoc(doc(db, "matchCandidates", cand.id), { status, decidedBy: uid, decidedAt: at, note: note || null });
  await addDoc(collection(db, "mergeLog"), {
    action,
    candidateId: cand.id,
    a: cand.a,
    b: cand.b,
    aName: cand.aName,
    bName: cand.bName,
    score: cand.score,
    newStatus: status,
    note: note || null,
    by: uid,
    at,
  });
}

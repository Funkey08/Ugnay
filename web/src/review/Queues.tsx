// Review console queues. English only: this is a team tool.
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { collection, doc, getDoc, getDocs, limit, orderBy, query, where } from "firebase/firestore";
import { db } from "../firebase";
import type { EntityType, Organization, Provider, Resource } from "../types";
import { FILTER_LANGUAGES, FLAG_LABELS, INFORMATIONAL_FLAGS, label, sourceName } from "../vocab";
import { placeLine } from "../lib/locations";
import { prettyPhone, telHref } from "../components/common";
import { addTeamClaim, decidePair, METHODS, setFlagStatus } from "./teamWrites";

export const COLLECTION: Record<EntityType, string> = { provider: "providers", organization: "organizations", resource: "resources" };

function useLoad<T>(load: () => Promise<T>, deps: unknown[]): { data: T | null; error: string | null; reload: () => void } {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [n, setN] = useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(load, deps);
  useEffect(() => {
    let alive = true;
    setError(null);
    run()
      .then((d) => alive && setData(d))
      .catch((e: unknown) => alive && setError(String(e)));
    return () => {
      alive = false;
    };
  }, [run, n]);
  return { data, error, reload: () => setN((x) => x + 1) };
}

function Status({ error, loading }: { error: string | null; loading: boolean }) {
  if (error) return <p role="alert">Could not load: {error}</p>;
  if (loading) return <p role="status">Loading</p>;
  return null;
}

// ----------------------------------------------------------------------------- flags
interface FlagDoc {
  id: string;
  entityType: EntityType;
  entityId: string;
  entityName: string;
  code: string;
  detail: string | null;
  status: string;
  note?: string | null;
}

export function FlagsQueue({ uid }: { uid: string }) {
  const { data, error, reload } = useLoad(async () => {
    const snap = await getDocs(query(collection(db, "flags"), where("status", "==", "open")));
    return snap.docs.map((d) => ({ ...(d.data() as FlagDoc), id: d.id }));
  }, []);
  const [showInfo, setShowInfo] = useState(false);
  const [code, setCode] = useState<string>("");
  const [busy, setBusy] = useState<string | null>(null);
  const counts = useMemo(() => {
    const c = new Map<string, number>();
    for (const f of data ?? []) c.set(f.code, (c.get(f.code) ?? 0) + 1);
    return [...c.entries()].filter(([k]) => showInfo || !INFORMATIONAL_FLAGS.includes(k)).sort((a, b) => b[1] - a[1]);
  }, [data, showInfo]);
  const current = code || counts[0]?.[0] || "";
  const rows = (data ?? []).filter((f) => f.code === current).slice(0, 200);
  const act = async (f: FlagDoc, status: "resolved" | "wont_fix") => {
    const note = window.prompt(status === "wont_fix" ? "Why dismiss this flag? (optional)" : "What did you do? (optional)") ?? "";
    setBusy(f.id);
    try {
      await setFlagStatus(uid, f.id, status, note);
      reload();
    } finally {
      setBusy(null);
    }
  };
  return (
    <section aria-labelledby="flags-h">
      <h2 id="flags-h">Open flags</h2>
      <Status error={error} loading={!data} />
      <label className="check">
        <input type="checkbox" checked={showInfo} onChange={() => setShowInfo(!showInfo)} />
        <span>Show informational flags (on nearly every record)</span>
      </label>
      <ul className="flag-codes">
        {counts.map(([c, n]) => (
          <li key={c}>
            <button type="button" className="chip-toggle" aria-pressed={c === current} onClick={() => setCode(c)}>
              {c} ({n})
            </button>
          </li>
        ))}
      </ul>
      {current && <p className="help">{FLAG_LABELS[current]}</p>}
      <table className="review-table">
        <thead>
          <tr>
            <th scope="col">Record</th>
            <th scope="col">Detail</th>
            <th scope="col">Actions</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((f) => (
            <tr key={f.id}>
              <td>
                <Link to={`/review/entity/${f.entityType}/${f.entityId}`}>{f.entityName}</Link>
                <span className="muted"> {f.entityType}</span>
              </td>
              <td>{f.detail}</td>
              <td className="actions">
                <Link className="btn btn-small" to={`/review/entity/${f.entityType}/${f.entityId}`}>
                  Fix
                </Link>
                <button type="button" className="btn btn-small" disabled={busy === f.id} onClick={() => act(f, "resolved")}>
                  Mark resolved
                </button>
                <button type="button" className="btn btn-small" disabled={busy === f.id} onClick={() => act(f, "wont_fix")}>
                  Dismiss
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

// ----------------------------------------------------------------------------- duplicates
export interface CandidateDoc {
  id: string;
  entityType: EntityType;
  a: string;
  b: string;
  aEntityId: string | null;
  bEntityId: string | null;
  aName: string;
  bName: string;
  score: number;
  reasons: string[];
  band: string;
  status: string;
  decidedBy?: string | null;
  decidedAt?: string | null;
}

type Entity = Provider | Organization | Resource;

function rowsFor(e: Entity | null, type: EntityType): [string, string][] {
  if (!e) return [];
  const p = e as Provider;
  const o = e as Organization;
  const r = e as unknown as Resource;
  const contact = "contact" in e && e.contact ? e.contact : { phones: [] as string[], emails: [] as string[], website: null as string | null };
  const kind = type === "provider" ? label("professions", p.profession, "en") : type === "organization" ? label("org_kinds", o.kind, "en") : r.kind;
  const rows: [string, string][] = [
    ["Name", e.displayName],
    [type === "provider" ? "Profession" : "Kind", kind],
  ];
  if (type === "resource") rows.push(["Channels", (r.channels ?? []).map((c) => `${c.type}: ${c.value}`).join(", ")]);
  if (type === "provider") rows.push(["Credentials", p.credentials.join(", ")], ["Memberships", p.membership.map((m) => `${m.body} ${m.tier ?? ""}`).join("; ")]);
  rows.push(
    ["Places", e.locations.map((l) => [l.label, l.street, placeLine(l)].filter(Boolean).join(", ")).join(" | ")],
    ["Phones", contact.phones.map(prettyPhone).join(", ")],
    ["Emails", contact.emails.join(", ")],
    ["Website", contact.website ?? ""],
    ["Languages", e.languages.map((l) => `${l.label} (${l.evidence})`).join(", ")],
    ["Sources", e.record.sourceIds.map(sourceName).join(", ")],
    ["Source pages", (e.sourceProfileUrls ?? []).map((s) => s.url).join(" ")],
  );
  if (type === "provider") rows.push(["Clinics", p.affiliations.map((a) => a.name ?? a.organizationId).join("; ")]);
  return rows;
}

async function loadEntity(type: EntityType, id: string | null): Promise<Entity | null> {
  if (!id) return null;
  const snap = await getDoc(doc(db, COLLECTION[type], id));
  return snap.exists() ? (snap.data() as Entity) : null;
}

function MergeView({ c, uid, onDone }: { c: CandidateDoc; uid: string; onDone: () => void }) {
  const { data } = useLoad(async () => Promise.all([loadEntity(c.entityType, c.aEntityId), loadEntity(c.entityType, c.bEntityId)]), [c.id]);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const decide = async (status: "merged" | "different", action: "merge" | "different") => {
    setBusy(true);
    try {
      await decidePair(uid, c, status, action, note);
      onDone();
    } finally {
      setBusy(false);
    }
  };
  const [a, b] = data ?? [null, null];
  const ra = rowsFor(a, c.entityType);
  const rb = rowsFor(b, c.entityType);
  return (
    <div className="merge-view" aria-label={`Compare ${c.aName} and ${c.bName}`}>
      <p>
        Score {c.score.toFixed(2)}. Why the matcher paired them: {c.reasons.join("; ")}.
      </p>
      <table className="review-table compare">
        <thead>
          <tr>
            <th scope="col">Field</th>
            <th scope="col">Record A</th>
            <th scope="col">Record B</th>
          </tr>
        </thead>
        <tbody>
          {ra.map(([k, v], i) => (
            <tr key={k} className={v && rb[i]?.[1] && v !== rb[i][1] ? "differs" : ""}>
              <th scope="row">{k}</th>
              <td>{v}</td>
              <td>{rb[i]?.[1]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <label className="select-label" htmlFor={`note-${c.id}`}>
        Note (optional)
      </label>
      <input id={`note-${c.id}`} value={note} onChange={(e) => setNote(e.target.value)} />
      <div className="actions">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => decide("merged", "merge")}>
          Merge: same {c.entityType === "provider" ? "person" : "place"}
        </button>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => decide("different", "different")}>
          Different {c.entityType === "provider" ? "people" : "places"}
        </button>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={onDone}>
          Skip for now
        </button>
      </div>
    </div>
  );
}

export function DuplicatesQueue({ uid }: { uid: string }) {
  const { data, error, reload } = useLoad(async () => {
    const snap = await getDocs(query(collection(db, "matchCandidates"), where("status", "==", "open")));
    return snap.docs.map((d) => ({ ...(d.data() as CandidateDoc), id: d.id })).sort((x, y) => y.score - x.score);
  }, []);
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <section aria-labelledby="dupes-h">
      <h2 id="dupes-h">Possible duplicates</h2>
      <Status error={error} loading={!data} />
      {data && data.length === 0 && <p>Nothing waiting. Every proposed pair has a decision.</p>}
      <ul className="review-list">
        {(data ?? []).map((c) => (
          <li key={c.id}>
            <button type="button" className="link-btn" aria-expanded={openId === c.id} onClick={() => setOpenId(openId === c.id ? null : c.id)}>
              {c.aName} and {c.bName}
            </button>{" "}
            <span className="muted">
              {c.entityType}, score {c.score.toFixed(2)}
            </span>
            {openId === c.id && (
              <MergeView
                c={c}
                uid={uid}
                onDone={() => {
                  setOpenId(null);
                  reload();
                }}
              />
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

// ----------------------------------------------------------------------------- merge log
interface LogDoc {
  id: string;
  action: string;
  candidateId: string;
  aName: string;
  bName: string;
  newStatus: string;
  note: string | null;
  by: string;
  at: string;
}

export function MergeLog({ uid }: { uid: string }) {
  const { data, error, reload } = useLoad(async () => {
    const [logSnap, decided] = await Promise.all([
      getDocs(query(collection(db, "mergeLog"), orderBy("at", "desc"), limit(200))),
      getDocs(query(collection(db, "matchCandidates"), where("status", "in", ["auto", "merged", "different"]))),
    ]);
    return {
      log: logSnap.docs.map((d) => ({ ...(d.data() as LogDoc), id: d.id })),
      pairs: decided.docs.map((d) => ({ ...(d.data() as CandidateDoc), id: d.id })).sort((x, y) => y.score - x.score),
    };
  }, []);
  const [busy, setBusy] = useState<string | null>(null);
  const undo = async (c: CandidateDoc) => {
    setBusy(c.id);
    try {
      // Undoing a merge keeps the two records apart on the next build; undoing "different" sends the pair back to the queue.
      await decidePair(uid, c, c.status === "different" ? "open" : "different", "undo", "");
      reload();
    } finally {
      setBusy(null);
    }
  };
  return (
    <section aria-labelledby="log-h">
      <h2 id="log-h">Merge log</h2>
      <Status error={error} loading={!data} />
      <h3>Team decisions</h3>
      {data && data.log.length === 0 && <p>No team decisions yet.</p>}
      <ul className="review-list">
        {(data?.log ?? []).map((l) => (
          <li key={l.id}>
            {l.at.slice(0, 16).replace("T", " ")}: {l.action} "{l.aName}" and "{l.bName}" (now {l.newStatus}){l.note ? `. Note: ${l.note}` : ""}
          </li>
        ))}
      </ul>
      <h3>Current merges and separations</h3>
      <table className="review-table">
        <thead>
          <tr>
            <th scope="col">Pair</th>
            <th scope="col">Status</th>
            <th scope="col">Decided by</th>
            <th scope="col">Undo</th>
          </tr>
        </thead>
        <tbody>
          {(data?.pairs ?? []).map((c) => (
            <tr key={c.id}>
              <td>
                {c.aName} and {c.bName} <span className="muted">({c.score.toFixed(2)})</span>
              </td>
              <td>{c.status === "auto" ? "merged automatically" : c.status}</td>
              <td>{c.decidedBy ? "team" : "pipeline"}</td>
              <td>
                <button type="button" className="btn btn-small" disabled={busy === c.id} onClick={() => undo(c)}>
                  {c.status === "different" ? "Send back to queue" : "Undo merge"}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

// ----------------------------------------------------------------------------- language worklist
const ONLINE = new Set(["video", "phone", "text_chat"]);

export function LanguageWorklist({ uid }: { uid: string }) {
  const { data, error, reload } = useLoad(async () => {
    const snap = await getDocs(query(collection(db, "providers"), where("record.flags", "array-contains", "LANGUAGE_UNVERIFIED"), limit(1000)));
    const rows = snap.docs.map((d) => d.data() as Provider).filter((p) => !p.record.isPlaceholder);
    const usFacing = (p: Provider) => (p.onlineOnly || p.formats.some((f) => ONLINE.has(f)) ? 1 : 0);
    return rows.sort((a, b) => usFacing(b) - usFacing(a) || b.record.completeness - a.record.completeness || a.sortName.localeCompare(b.sortName));
  }, []);
  const [sel, setSel] = useState<Provider | null>(null);
  const [langs, setLangs] = useState<string[]>([]);
  const [method, setMethod] = useState<string>(METHODS[0]);
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState<string | null>(null);
  const save = async () => {
    if (!sel || !langs.length) return;
    for (const code of langs) {
      const info = FILTER_LANGUAGES.find((l) => l.code === code);
      await addTeamClaim({ uid, entityType: "provider", entityId: sel.id, field: "languages", value: { code, label: info?.en ?? code }, method, note });
    }
    setSaved(`Saved ${langs.length} verified language(s) for ${sel.displayName}.`);
    setLangs([]);
    setNote("");
    setSel(null);
    reload();
  };
  return (
    <section aria-labelledby="lw-h" className="worklist">
      <h2 id="lw-h">Verify languages</h2>
      <p className="help">Providers with no confirmed language. US-facing formats (video, phone, chat) first, then the most complete records.</p>
      <Status error={error} loading={!data} />
      {saved && <p role="status">{saved}</p>}
      <div className="worklist-grid">
        <ol className="review-list">
          {(data ?? []).slice(0, 100).map((p) => (
            <li key={p.id}>
              <button type="button" className="link-btn" aria-pressed={sel?.id === p.id} onClick={() => setSel(p)}>
                {p.displayName}
              </button>{" "}
              <span className="muted">
                {label("professions", p.profession, "en")}, {placeLine(p.locations[0]) || "no place"}
              </span>
            </li>
          ))}
        </ol>
        {sel && (
          <div className="call-panel" aria-label={`Verify languages for ${sel.displayName}`}>
            <h3>{sel.displayName}</h3>
            <p>
              {sel.contact.phones.map((ph) => (
                <a key={ph} className="btn btn-small" href={telHref(ph)}>
                  {prettyPhone(ph)}
                </a>
              ))}
              {sel.contact.emails.map((e) => (
                <a key={e} className="btn btn-small" href={`mailto:${e}`}>
                  {e}
                </a>
              ))}
              {!sel.contact.phones.length && !sel.contact.emails.length && <span>No phone or email on file.</span>}
            </p>
            <details open>
              <summary>Call script</summary>
              <ol>
                <li>
                  "Hello, I am calling from Ugnay, a directory that helps Filipinos in the United States find mental health care in their
                  language. May I ask two quick questions?" (Tagalog: "Magandang araw po, taga-Ugnay po ako...")
                </li>
                <li>"Which languages can {sel.name.given ?? "the doctor"} use in sessions? For example Tagalog, Ilocano or Cebuano."</li>
                <li>"Do they offer online sessions to clients outside the Philippines?"</li>
                <li>"Our listing was copied from a public directory. Would they like it changed or removed?" Note the answer below.</li>
              </ol>
            </details>
            <p>Likely now: {sel.languages.map((l) => `${l.label} (${l.evidence})`).join(", ") || "none"}</p>
            <fieldset className="filter-group">
              <legend>Languages heard</legend>
              <div className="chip-toggle-list">
                {FILTER_LANGUAGES.map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    className="chip-toggle"
                    aria-pressed={langs.includes(l.code)}
                    onClick={() => setLangs(langs.includes(l.code) ? langs.filter((x) => x !== l.code) : [...langs, l.code])}
                  >
                    {l.en}
                  </button>
                ))}
              </div>
            </fieldset>
            <label className="select-label" htmlFor="lw-method">
              How did you confirm it?
            </label>
            <select id="lw-method" value={method} onChange={(e) => setMethod(e.target.value)}>
              {METHODS.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
            <label className="select-label" htmlFor="lw-note">
              Note (optional)
            </label>
            <input id="lw-note" value={note} onChange={(e) => setNote(e.target.value)} />
            <div className="actions">
              <button type="button" className="btn btn-primary" disabled={!langs.length} onClick={save}>
                Save verified languages
              </button>
              <Link className="btn btn-secondary" to={`/review/entity/provider/${sel.id}`}>
                Open full editor
              </Link>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

// ----------------------------------------------------------------------------- feedback
export function FeedbackList() {
  const { data, error } = useLoad(async () => {
    const snap = await getDocs(query(collection(db, "feedback"), limit(500)));
    return snap.docs.map((d) => d.data() as { entityId: string; listingWorked: boolean | null; spokeMyLanguage: boolean | null });
  }, []);
  const byEntity = useMemo(() => {
    const m = new Map<string, { worked: number; notWorked: number; spoke: number; notSpoke: number }>();
    for (const f of data ?? []) {
      const r = m.get(f.entityId) ?? { worked: 0, notWorked: 0, spoke: 0, notSpoke: 0 };
      if (f.listingWorked === true) r.worked++;
      if (f.listingWorked === false) r.notWorked++;
      if (f.spokeMyLanguage === true) r.spoke++;
      if (f.spokeMyLanguage === false) r.notSpoke++;
      m.set(f.entityId, r);
    }
    return [...m.entries()];
  }, [data]);
  return (
    <section aria-labelledby="fb-h">
      <h2 id="fb-h">Visitor feedback</h2>
      <Status error={error} loading={!data} />
      {data && data.length === 0 && <p>No feedback yet.</p>}
      <table className="review-table">
        <thead>
          <tr>
            <th scope="col">Record</th>
            <th scope="col">Listing worked (yes / no)</th>
            <th scope="col">Spoke my language (yes / no)</th>
          </tr>
        </thead>
        <tbody>
          {byEntity.map(([id, r]) => (
            <tr key={id}>
              <td>
                <Link to={`/review/entity/${id.startsWith("o_") ? "organization" : "provider"}/${id}`}>{id}</Link>
              </td>
              <td>
                {r.worked} / {r.notWorked}
              </td>
              <td>
                {r.spoke} / {r.notSpoke}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

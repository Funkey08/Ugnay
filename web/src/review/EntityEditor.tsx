import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { collection, doc, getDoc, getDocs, query, where } from "firebase/firestore";
import { db } from "../firebase";
import type { EntityType, Organization, Provider, Resource } from "../types";
import { codes, FILTER_LANGUAGES, FLAG_LABELS, label, sourceName } from "../vocab";
import { placeLine } from "../lib/locations";
import { prettyPhone } from "../components/common";
import { COLLECTION } from "./Queues";
import { addTeamClaim, METHODS, setFlagStatus, TEAM_FIELDS, withdrawClaim, type TeamField } from "./teamWrites";

interface ClaimDoc {
  id: string;
  field: string;
  value: unknown;
  sourceId: string;
  evidence: string;
  observedAt: string | null;
  active: boolean;
  method?: string;
  note?: string | null;
  createdBy?: string;
}

interface FlagDoc {
  id: string;
  code: string;
  detail: string | null;
  status: string;
}

const FIELD_HELP: Record<TeamField, string> = {
  languages: "A language you heard them use, or that they confirmed.",
  locations: "City and province (Philippines) or city and state (US), for example \"Marikina City\" or \"Daly City, California\".",
  "contact.phones": "Phone number with country code, for example +63 917 000 0000.",
  "contact.emails": "Email address.",
  "contact.website": "Website address, starting with https://",
  "contact.bookingUrl": "Booking page address, starting with https://",
  profession: "Their profession.",
  acceptingNewClients: "Are they accepting new clients?",
  onlineOnly: "Do they only see clients online?",
  formats: "A format they offer.",
  "record.published": "Show this record on the public site?",
  "record.reviewerNotes": "A note for the team (not shown to visitors).",
};

function show(v: unknown): string {
  if (v == null) return "";
  if (typeof v === "object") {
    const o = v as Record<string, unknown>;
    if (typeof o.label === "string") return o.label;
    if (typeof o.code === "string") return o.code;
    return JSON.stringify(v);
  }
  return String(v);
}

function ValueInput({ field, value, setValue }: { field: TeamField; value: string; setValue: (v: string) => void }) {
  const id = "ee-value";
  if (field === "languages") {
    return (
      <select id={id} value={value} onChange={(e) => setValue(e.target.value)}>
        <option value="">Choose a language</option>
        {FILTER_LANGUAGES.map((l) => (
          <option key={l.code} value={l.code}>
            {l.en}
          </option>
        ))}
      </select>
    );
  }
  if (field === "profession") {
    return (
      <select id={id} value={value} onChange={(e) => setValue(e.target.value)}>
        <option value="">Choose a profession</option>
        {codes("professions").map((c) => (
          <option key={c} value={c}>
            {label("professions", c, "en")}
          </option>
        ))}
      </select>
    );
  }
  if (field === "formats") {
    return (
      <select id={id} value={value} onChange={(e) => setValue(e.target.value)}>
        <option value="">Choose a format</option>
        {codes("formats").map((c) => (
          <option key={c} value={c}>
            {label("formats", c, "en")}
          </option>
        ))}
      </select>
    );
  }
  if (field === "acceptingNewClients" || field === "onlineOnly" || field === "record.published") {
    return (
      <select id={id} value={value} onChange={(e) => setValue(e.target.value)}>
        <option value="">Choose</option>
        <option value="true">Yes</option>
        <option value="false">No</option>
      </select>
    );
  }
  return <input id={id} value={value} onChange={(e) => setValue(e.target.value)} />;
}

export function EntityEditor({ uid }: { uid: string }) {
  const { type, id } = useParams();
  const et = (type ?? "provider") as EntityType;
  const [entity, setEntity] = useState<Provider | Organization | Resource | null | undefined>(undefined);
  const [claims, setClaims] = useState<ClaimDoc[]>([]);
  const [flags, setFlags] = useState<FlagDoc[]>([]);
  const [n, setN] = useState(0);
  const [field, setField] = useState<TeamField>("languages");
  const [value, setValue] = useState("");
  const [method, setMethod] = useState<string>(METHODS[0]);
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id || !COLLECTION[et]) return;
    let alive = true;
    (async () => {
      const [snap, cs, fs] = await Promise.all([
        getDoc(doc(db, COLLECTION[et], id)),
        getDocs(query(collection(db, "claims"), where("entityId", "==", id))),
        getDocs(query(collection(db, "flags"), where("entityId", "==", id))),
      ]);
      if (!alive) return;
      setEntity(snap.exists() ? (snap.data() as Provider) : null);
      setClaims(cs.docs.map((d) => ({ ...(d.data() as ClaimDoc), id: d.id })));
      setFlags(fs.docs.map((d) => ({ ...(d.data() as FlagDoc), id: d.id })));
    })().catch((e) => setError(String(e)));
    return () => {
      alive = false;
    };
  }, [et, id, n]);

  if (error) return <p role="alert">Could not load: {error}</p>;
  if (entity === undefined) return <p role="status">Loading</p>;
  if (entity === null || !id) return <p role="alert">No record with this ID. It may have been merged into another record.</p>;

  const parsedValue = (): unknown => {
    if (field === "languages") {
      const info = FILTER_LANGUAGES.find((l) => l.code === value);
      return { code: value, label: info?.en ?? value };
    }
    if (field === "acceptingNewClients" || field === "onlineOnly" || field === "record.published") return value === "true";
    return value.trim();
  };

  const submit = async () => {
    setMsg(null);
    if (!value.trim()) {
      setMsg("Enter a value first.");
      return;
    }
    try {
      await addTeamClaim({ uid, entityType: et, entityId: id, field, value: parsedValue(), method, note });
      setMsg(`Saved: ${field} = ${value}. It will show after the next build.`);
      setValue("");
      setNote("");
      setN(n + 1);
    } catch (e) {
      setMsg(`Could not save: ${String(e)}`);
    }
  };

  const teamClaims = claims.filter((c) => c.sourceId === "team");
  const openFlags = flags.filter((f) => f.status === "open");
  const loc = entity.locations?.[0];
  const publicPath = et === "provider" ? `/p/${id}` : et === "organization" ? `/o/${id}` : `/r/${id}`;
  return (
    <section className="entity-editor" aria-labelledby="ee-h">
      <h2 id="ee-h">{entity.displayName}</h2>
      <p>
        {et}, {entity.record.published ? "published" : "not published"}, sources: {entity.record.sourceIds.map(sourceName).join(", ")}.{" "}
        {entity.record.published && <Link to={publicPath}>Open public page</Link>}
      </p>
      <dl className="summary">
        <dt>Place</dt>
        <dd>{loc ? [loc.label, loc.street, placeLine(loc)].filter(Boolean).join(", ") : "none"}</dd>
        <dt>Phones</dt>
        <dd>{"contact" in entity ? entity.contact.phones.map(prettyPhone).join(", ") || "none" : "n/a"}</dd>
        <dt>Languages</dt>
        <dd>{entity.languages.map((l) => `${l.label} (${l.evidence})`).join(", ") || "none"}</dd>
        <dt>Flags</dt>
        <dd>{entity.record.flags.join(", ") || "none"}</dd>
      </dl>

      <h3>Open flags</h3>
      {openFlags.length === 0 && <p>None.</p>}
      <ul className="review-list">
        {openFlags.map((f) => (
          <li key={f.id}>
            <strong>{f.code}</strong>: {f.detail ?? FLAG_LABELS[f.code]}{" "}
            <button type="button" className="btn btn-small" onClick={() => setFlagStatus(uid, f.id, "resolved", "").then(() => setN(n + 1))}>
              Mark resolved
            </button>
            <button type="button" className="btn btn-small" onClick={() => setFlagStatus(uid, f.id, "wont_fix", "").then(() => setN(n + 1))}>
              Dismiss
            </button>
          </li>
        ))}
      </ul>

      <h3>Add a verified fact</h3>
      <form
        className="ee-form"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <label className="select-label" htmlFor="ee-field">
          Field
        </label>
        <select
          id="ee-field"
          value={field}
          onChange={(e) => {
            setField(e.target.value as TeamField);
            setValue("");
          }}
        >
          {TEAM_FIELDS.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
        <p className="help">{FIELD_HELP[field]}</p>
        <label className="select-label" htmlFor="ee-value">
          Value
        </label>
        <ValueInput field={field} value={value} setValue={setValue} />
        <label className="select-label" htmlFor="ee-method">
          How did you confirm it?
        </label>
        <select id="ee-method" value={method} onChange={(e) => setMethod(e.target.value)}>
          {METHODS.map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
        <label className="select-label" htmlFor="ee-note">
          Note or reason (optional)
        </label>
        <input id="ee-note" value={note} onChange={(e) => setNote(e.target.value)} />
        <button type="submit" className="btn btn-primary">
          Save verified fact
        </button>
        {msg && <p role="status">{msg}</p>}
      </form>

      <h3>Team facts on this record</h3>
      {teamClaims.length === 0 && <p>None yet.</p>}
      <ul className="review-list">
        {teamClaims.map((c) => (
          <li key={c.id}>
            {c.field} = {show(c.value)} ({c.observedAt}, {c.method ?? "method not recorded"}){c.note ? `: ${c.note}` : ""}{" "}
            {c.active ? (
              <button type="button" className="btn btn-small" onClick={() => withdrawClaim(uid, c.id, "").then(() => setN(n + 1))}>
                Withdraw
              </button>
            ) : (
              <span className="muted">withdrawn</span>
            )}
          </li>
        ))}
      </ul>
      <p className="help">
        {claims.length - teamClaims.length} facts from sources are stored for this record. Every public value is chosen from these facts on
        each build.
      </p>
    </section>
  );
}

import { useId, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { Check, ChevronRight, CircleHelp, FlaskConical, Info, LifeBuoy, MapPinOff, MessageSquareText, Phone, X } from "lucide-react";
import { Icon, type LucideIcon } from "./icons";
import { useI18n, type Key } from "../i18n";
import { useDirectory, type DirectoryData } from "../data/DataContext";
import type { Evidence, LanguageEntry, ProvenanceEntry } from "../types";
import { languageLabel, sourceName, sourceUrl } from "../vocab";

// ----------------------------------------------------------------------------- crisis strip
export function CrisisStrip() {
  const { t } = useI18n();
  return (
    <aside className="crisis-strip" aria-label={t("crisis.region")}>
      <div className="crisis-inner">
        <p className="crisis-text">
          <Icon as={LifeBuoy} size={16} className="crisis-icon" />
          {/* On small screens the short line shows and the full message stays available to screen readers. */}
          <span className="crisis-short" aria-hidden="true">
            {t("crisis.short")}
          </span>
          <span className="crisis-full">{t("crisis.strip")}</span>
        </p>
        <div className="crisis-actions">
          <a className="crisis-link" href="tel:988">
            <Icon as={Phone} size={14} />
            {t("crisis.call988")}
          </a>
          <a className="crisis-link" href="sms:988">
            <Icon as={MessageSquareText} size={14} />
            {t("crisis.text988")}
          </a>
          <a className="crisis-link" href="tel:911">
            <Icon as={Phone} size={14} />
            {t("crisis.call911")}
          </a>
          <Link className="crisis-more" to="/crisis">
            {t("crisis.more")}
            <Icon as={ChevronRight} size={14} />
          </Link>
        </div>
      </div>
    </aside>
  );
}

// ----------------------------------------------------------------------------- evidence

export function evidenceKey(e: Evidence): Key {
  return `ev.${e}` as Key;
}

export function evidenceLongKey(e: Evidence): Key {
  return `ev.long.${e}` as Key;
}

export function LanguageChip({ entry }: { entry: LanguageEntry }) {
  const { t, lang } = useI18n();
  const name = languageLabel(entry.code, lang, entry.rawLabel ?? entry.label);
  const showWord = entry.evidence === "inferred" || entry.evidence === "self_reported" || entry.evidence === "unknown";
  return (
    <span className={`lang-chip ev-${entry.evidence}`} title={t(evidenceLongKey(entry.evidence))}>
      {entry.evidence === "verified" && <Icon as={Check} size={14} className="ev-icon" />}
      {name}
      {entry.codeSwitching && entry.codeSwitching.length > 1 && <span className="lang-mix"> (Taglish)</span>}
      {showWord ? <span className="ev-word"> ({t(evidenceKey(entry.evidence))})</span> : <span className="sr-only"> ({t(evidenceKey(entry.evidence))})</span>}
    </span>
  );
}

export function LanguageChips({ entries, max }: { entries: LanguageEntry[]; max?: number }) {
  const sorted = [...entries].sort((a, b) => rank(a.evidence) - rank(b.evidence));
  const shown = max ? sorted.slice(0, max) : sorted;
  return (
    <ul className="chip-list" aria-label="Languages">
      {shown.map((e, i) => (
        <li key={`${e.code}-${e.evidence}-${i}`}>
          <LanguageChip entry={e} />
        </li>
      ))}
      {max && sorted.length > max && <li className="chip-more">+{sorted.length - max}</li>}
    </ul>
  );
}

function rank(e: Evidence): number {
  return { verified: 0, self_reported: 1, stated_by_source: 2, inferred: 3, unknown: 4 }[e];
}

const BADGE_ICONS = { sample: FlaskConical, warn: CircleHelp, info: MapPinOff } as const;

export function Badge({ kind, children }: { kind: "sample" | "warn" | "info"; children: ReactNode }) {
  return (
    <span className={`badge badge-${kind}`}>
      <Icon as={BADGE_ICONS[kind]} size={13} />
      {children}
    </span>
  );
}

// ----------------------------------------------------------------------------- provenance
export function formatDate(iso: string | null | undefined, locale: string): string {
  if (!iso) return "";
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00Z` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(locale, { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
}

interface ProvenanceProps {
  field: string; // provenance key, for example "contact.phones"
  title: string; // visible section title, used in the button label
  prov: Record<string, ProvenanceEntry>;
  profileUrls: { sourceId: string; url: string }[];
  languages?: LanguageEntry[]; // for the languages section: one line per language
}

export function Provenance({ field, title, prov, profileUrls, languages }: ProvenanceProps) {
  const { t, locale, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const id = useId();
  const entry = prov[field];
  const urlFor = (sid: string) => profileUrls.find((p) => p.sourceId === sid)?.url ?? sourceUrl(sid);
  const sourceLine = (sid: string) => {
    const url = urlFor(sid);
    if (sid === "inference") return <span>{t("prov.inference")}</span>;
    if (sid === "team") return <span>{t("prov.team")}</span>;
    return url ? (
      <a href={url} target="_blank" rel="noreferrer noopener">
        {sourceName(sid)}
      </a>
    ) : (
      <span>{sourceName(sid)}</span>
    );
  };
  return (
    <>
      <button type="button" className="prov-btn" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        <Icon as={Info} size={16} />
        <span className="sr-only">{t("prov.button", { field: title })}</span>
      </button>
      {open && (
        <div className="prov-panel" id={id} role="note">
          {languages ? (
            languages.length ? (
              <ul>
                {languages.map((l, i) => (
                  <li key={`${l.code}-${l.evidence}-${i}`}>
                    <strong>{languageLabel(l.code, lang, l.label)}</strong>: {t(evidenceLongKey(l.evidence))}.{" "}
                    {t("prov.from")}{" "}
                    {l.sourceIds.map((s, i) => (
                      <span key={s}>
                        {i > 0 && ", "}
                        {sourceLine(s)}
                      </span>
                    ))}
                  </li>
                ))}
              </ul>
            ) : (
              <p>{t("prov.none")}</p>
            )
          ) : entry ? (
            <>
              <p className="prov-line">
                {t("prov.from")}{" "}
                {entry.sourceIds.map((s, i) => (
                  <span key={s}>
                    {i > 0 && ", "}
                    {sourceLine(s)}
                  </span>
                ))}
              </p>
              {entry.observedAt && <p className="prov-line">{t("prov.observed", { date: formatDate(entry.observedAt, locale) })}</p>}
              <p className="prov-line">{t("prov.how", { evidence: t(evidenceLongKey(entry.evidence)) })}</p>
            </>
          ) : (
            <p>{t("prov.none")}</p>
          )}
          <button type="button" className="link-btn prov-close" onClick={() => setOpen(false)}>
            <Icon as={X} size={14} />
            {t("common.close")}
          </button>
        </div>
      )}
    </>
  );
}

/** A section heading with its provenance button. */
export function FieldHeading({ title, children, level = 2, icon }: { title: string; children?: ReactNode; level?: 2 | 3; icon?: LucideIcon }) {
  const H = level === 2 ? "h2" : "h3";
  return (
    <div className="field-head">
      <H className="field-heading">
        {icon && (
          <span className="title-icon">
            <Icon as={icon} size={17} />
          </span>
        )}
        {title}
      </H>
      {children}
    </div>
  );
}

// ----------------------------------------------------------------------------- data gate
export function WithData({ children }: { children: (data: DirectoryData) => ReactNode }) {
  const state = useDirectory();
  const { t } = useI18n();
  if (state.status === "loading") {
    return (
      <div className="loading" role="status">
        <p className="loading-text">{t("common.loading")}</p>
        <div className="skeleton-list" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="skeleton-card">
              <span className="sk sk-avatar" />
              <span className="sk sk-line w60" />
              <span className="sk sk-line w40" />
              <span className="sk sk-line w80" />
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (state.status === "error") {
    return (
      <div className="error" role="alert">
        <p>{t("common.loadError")}</p>
        <pre className="error-detail">{state.error}</pre>
      </div>
    );
  }
  return <>{children(state.data)}</>;
}

export function telHref(e164: string): string {
  return `tel:${e164.replace(/[^+\d]/g, "")}`;
}

export function prettyPhone(e164: string): string {
  const m = e164.match(/^\+63(\d+)$/);
  if (m) {
    const d = m[1];
    if (d.startsWith("9") && d.length === 10) return `+63 ${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`;
    if (d.startsWith("2") && d.length === 9) return `+63 2 ${d.slice(1, 5)} ${d.slice(5)}`;
    if (d.startsWith("2") && d.length === 8) return `+63 2 ${d.slice(1, 4)} ${d.slice(4)}`; // older 7-digit Metro Manila numbers
    return `+63 ${d}`;
  }
  const us = e164.match(/^\+1(\d{3})(\d{3})(\d{4})$/);
  if (us) return `+1 (${us[1]}) ${us[2]}-${us[3]}`;
  return e164;
}

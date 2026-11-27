import { Link } from "react-router-dom";
import { DateTime } from "luxon";
import { useI18n } from "../i18n";
import type { Prepared } from "../lib/search";
import { placeLine } from "../lib/locations";
import { feeText } from "../lib/money";
import { formatSlot, nextSlot } from "../lib/time";
import { label } from "../vocab";
import type { Cost, Provider } from "../types";
import { Badge, formatDate, LanguageChips } from "./common";

export function entityPath(p: Prepared): string {
  const e = p.entry;
  return e.type === "provider" ? `/p/${e.item.id}` : e.type === "organization" ? `/o/${e.item.id}` : `/r/${e.item.id}`;
}

const JURISDICTION: Record<string, string> = { PH: "Philippines" };

export function jurisdictionName(code: string): string {
  if (JURISDICTION[code]) return JURISDICTION[code];
  if (code.startsWith("US-")) return code.slice(3);
  return code;
}

export function useFeeWords() {
  const { t } = useI18n();
  return {
    to: t("common.to"),
    free: t("fee.free"),
    sliding: t("fee.sliding"),
    per: { session: t("fee.per.session"), consultation: t("fee.per.consultation"), hour: t("fee.per.hour") },
  };
}

export function FeeLine({ cost, payment }: { cost: Cost | undefined; payment?: string[] }) {
  const { t } = useI18n();
  const words = useFeeWords();
  const fee = feeText(cost, words);
  if (!fee) {
    if (payment?.includes("free")) return <span>{t("fee.free")}</span>;
    return null;
  }
  return (
    <span>
      {fee.main}
      {fee.approx && <span className="approx"> ({t("fee.approx", { usd: fee.approx })})</span>}
    </span>
  );
}

export function ResultCard({ p, visitorZone }: { p: Prepared; visitorZone: string }) {
  const { t, lang, locale } = useI18n();
  const e = p.entry;
  const it = e.item;
  const path = entityPath(p);
  const loc = it.locations?.[0];
  const flags = it.record?.flags ?? [];
  const hasStreet = (it.locations ?? []).some((l) => l.street);
  const kind =
    e.type === "provider"
      ? [
          // "Licensed therapist (LMFT, LCSW, LPC)" reads oddly next to "LMFT", so drop the parenthetical when credentials exist.
          (e.item.credentials ?? []).length ? label("professions", e.item.profession, lang).replace(/\s*\(.*\)$/, "") : label("professions", e.item.profession, lang),
          (e.item.credentials ?? []).join(", "),
        ].filter(Boolean).join(", ")
      : e.type === "organization"
        ? label("org_kinds", e.item.kind, lang)
        : t("card.supportGroup");
  const formats = e.type === "resource" ? [] : e.item.formats ?? [];
  const occ = e.type === "resource" ? null : nextSlot(e.item.availability, visitorZone, DateTime.now());
  const asOf = e.type === "resource" ? null : e.item.availability?.asOf;
  const licenses = e.type === "provider" ? (e.item as Provider).licenses ?? [] : [];
  const jurisdictions = [...new Set(licenses.map((l) => jurisdictionName(l.jurisdiction)))];
  const payment = e.type === "organization" ? e.item.payment : undefined;
  return (
    <article className="card" aria-labelledby={`h-${it.id}`}>
      <h3 className="card-title" id={`h-${it.id}`}>
        <Link to={path}>{it.displayName}</Link>
      </h3>
      {kind && <p className="card-kind">{kind}</p>}
      <p className="card-place">
        {loc ? placeLine(loc) : p.online ? t("card.online") : null}
        {loc && p.online && !p.inPerson ? ` (${t("card.online")})` : ""}
      </p>
      {(it.record?.isPlaceholder || flags.includes("LANGUAGE_UNVERIFIED") || (!hasStreet && e.type !== "resource")) && (
        <p className="badges">
          {it.record?.isPlaceholder && <Badge kind="sample">{t("card.sample")}</Badge>}
          {flags.includes("LANGUAGE_UNVERIFIED") && <Badge kind="warn">{t("card.langUnverified")}</Badge>}
          {!hasStreet && e.type !== "resource" && <Badge kind="info">{t("card.noAddress")}</Badge>}
        </p>
      )}
      {it.languages?.length > 0 && <LanguageChips entries={it.languages} max={6} />}
      {formats.length > 0 && <p className="card-line">{formats.map((f) => label("formats", f, lang)).join(", ")}</p>}
      {e.type !== "resource" && (
        <p className="card-line">
          <FeeLine cost={e.item.cost} payment={payment} />
        </p>
      )}
      {occ && (
        <p className="card-line">
          {t("card.next", {
            when: formatSlot(occ, locale, t("common.to")),
            asOf: asOf ? t("card.asOf", { date: formatDate(asOf, locale) }) : "",
          })}
        </p>
      )}
      {jurisdictions.length > 0 && <p className="card-line">{t("card.licensedIn", { places: jurisdictions.join(", ") })}</p>}
      <p className="card-foot">
        <Link to={`${path}#sources`}>{t("card.howWeKnow")}</Link>
      </p>
    </article>
  );
}

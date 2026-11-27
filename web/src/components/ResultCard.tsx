import { Link } from "react-router-dom";
import { DateTime } from "luxon";
import { BadgeCheck, CalendarClock, ChevronRight, Info, MapPin, UsersRound, Wallet } from "lucide-react";
import { useI18n } from "../i18n";
import type { Prepared } from "../lib/search";
import { placeLine } from "../lib/locations";
import { feeText } from "../lib/money";
import { formatSlot, nextSlot } from "../lib/time";
import { label } from "../vocab";
import type { Cost, Provider } from "../types";
import { Badge, formatDate, LanguageChips } from "./common";
import { FORMAT_ICONS, Icon, ORG_ICONS, PROFESSION_ICONS, type LucideIcon } from "./icons";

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

/** Initials for a person's avatar, skipping titles such as "Dr." and single letters such as middle initials. */
export function initials(name: string): string {
  const words = name
    .replace(/\b(Dr|Dra|Mr|Mrs|Ms|Jr|Sr|III|II|IV)\.?(?=\s|$)/g, "")
    .split(/\s+/)
    .filter((w) => w.length > 2 || (w.length === 2 && !w.endsWith(".")));
  if (!words.length) return name.slice(0, 1).toUpperCase();
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : "";
  return (first + last).toUpperCase();
}

export function Avatar({ name, icon, tone, size = "md" }: { name: string; icon?: LucideIcon; tone: "person" | "org" | "group"; size?: "md" | "lg" }) {
  return (
    <span className={`avatar avatar-${tone} avatar-${size}`} aria-hidden="true">
      {icon ? <Icon as={icon} size={size === "lg" ? 30 : 22} /> : initials(name)}
    </span>
  );
}

export function ResultCard({ p, visitorZone, index = 0 }: { p: Prepared; visitorZone: string; index?: number }) {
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
  const kindIcon =
    e.type === "provider" ? PROFESSION_ICONS[e.item.profession ?? ""] : e.type === "organization" ? ORG_ICONS[e.item.kind ?? ""] : UsersRound;
  const formats = e.type === "resource" ? [] : e.item.formats ?? [];
  const occ = e.type === "resource" ? null : nextSlot(e.item.availability, visitorZone, DateTime.now());
  const asOf = e.type === "resource" ? null : e.item.availability?.asOf;
  const licenses = e.type === "provider" ? (e.item as Provider).licenses ?? [] : [];
  const jurisdictions = [...new Set(licenses.map((l) => jurisdictionName(l.jurisdiction)))];
  const payment = e.type === "organization" ? e.item.payment : undefined;
  const place = loc ? placeLine(loc) : p.online ? t("card.online") : null;
  const words = useFeeWords();
  const hasFee = e.type !== "resource" && (!!feeText(e.item.cost, words) || !!payment?.includes("free"));
  return (
    <article className="card result-card" aria-labelledby={`h-${it.id}`} style={{ ["--i" as string]: Math.min(index, 12) }}>
      <div className="card-top">
        {e.type === "provider" ? (
          <Avatar name={it.displayName} tone="person" />
        ) : (
          <Avatar name={it.displayName} tone={e.type === "organization" ? "org" : "group"} icon={kindIcon ?? UsersRound} />
        )}
        <div className="card-heading">
          <h3 className="card-title" id={`h-${it.id}`}>
            <Link to={path}>{it.displayName}</Link>
          </h3>
          {kind && (
            <p className="card-kind">
              {e.type === "provider" && kindIcon && <Icon as={kindIcon} size={15} />}
              {kind}
            </p>
          )}
        </div>
      </div>
      {place && (
        <p className="card-place">
          <Icon as={MapPin} size={15} />
          <span>
            {place}
            {loc && p.online && !p.inPerson ? ` (${t("card.online")})` : ""}
          </span>
        </p>
      )}
      {(it.record?.isPlaceholder || flags.includes("LANGUAGE_UNVERIFIED") || (!hasStreet && e.type !== "resource")) && (
        <p className="badges">
          {it.record?.isPlaceholder && <Badge kind="sample">{t("card.sample")}</Badge>}
          {flags.includes("LANGUAGE_UNVERIFIED") && <Badge kind="warn">{t("card.langUnverified")}</Badge>}
          {!hasStreet && e.type !== "resource" && <Badge kind="info">{t("card.noAddress")}</Badge>}
        </p>
      )}
      {it.languages?.length > 0 && <LanguageChips entries={it.languages} max={6} />}
      <div className="card-facts">
        {formats.length > 0 && (
          <p className="card-line">
            <span className="format-icons">
              {formats.map((f) => (FORMAT_ICONS[f] ? <Icon key={f} as={FORMAT_ICONS[f]} size={15} /> : null))}
            </span>
            <span>{formats.map((f) => label("formats", f, lang)).join(", ")}</span>
          </p>
        )}
        {hasFee && (
          <p className="card-line">
            <Icon as={Wallet} size={15} />
            <FeeLine cost={e.item.cost} payment={payment} />
          </p>
        )}
        {occ && (
          <p className="card-line">
            <Icon as={CalendarClock} size={15} />
            <span>
              {t("card.next", {
                when: formatSlot(occ, locale, t("common.to")),
                asOf: asOf ? t("card.asOf", { date: formatDate(asOf, locale) }) : "",
              })}
            </span>
          </p>
        )}
        {jurisdictions.length > 0 && (
          <p className="card-line">
            <Icon as={BadgeCheck} size={15} />
            <span>{t("card.licensedIn", { places: jurisdictions.join(", ") })}</span>
          </p>
        )}
      </div>
      <p className="card-foot">
        <Link to={`${path}#sources`} className="card-how">
          <Icon as={Info} size={14} />
          {t("card.howWeKnow")}
        </Link>
        <Icon as={ChevronRight} size={18} className="card-chevron" />
      </p>
    </article>
  );
}

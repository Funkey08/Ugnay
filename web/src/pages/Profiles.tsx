import { useMemo, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { DateTime } from "luxon";
import { useI18n, type Key } from "../i18n";
import type { DirectoryData } from "../data/DataContext";
import type { Channel, Contact, Location, Organization, Provider, Resource } from "../types";
import { Badge, FieldHeading, formatDate, LanguageChips, prettyPhone, Provenance, telHref, WithData } from "../components/common";
import { FeeLine, jurisdictionName } from "../components/ResultCard";
import { Feedback } from "../components/Feedback";
import { placeLine } from "../lib/locations";
import { formatSlot, nextSlot, visitorZone } from "../lib/time";
import { RATE_DATE } from "../lib/money";
import { label, languageLabel, professionAbout, sourceName, sourceUrl } from "../vocab";
import {
  ArrowLeft, Award, BadgeCheck, Building2, CalendarCheck, Clock, ExternalLink, FileText, Globe, Info, Languages, LifeBuoy,
  Mail, MapPin, MessageSquareText, MessagesSquare, Phone, Share2, ShieldAlert, UserRound, Users, Video, Wallet,
} from "lucide-react";
import { Icon, ORG_ICONS, type LucideIcon } from "../components/icons";
import { Avatar } from "../components/ResultCard";

// ----------------------------------------------------------------------------- shared pieces
function BackLink() {
  const { t } = useI18n();
  const navigate = useNavigate();
  return (
    <p className="back">
      <Link
        to="/browse"
        onClick={(e) => {
          if (window.history.length > 1) {
            e.preventDefault();
            navigate(-1);
          }
        }}
      >
        <Icon as={ArrowLeft} size={16} />
        {t("profile.back")}
      </Link>
    </p>
  );
}

const FIELD_ICONS: Record<string, LucideIcon> = {
  languages: Languages,
  "contact.phones": Phone,
  "contact.emails": Mail,
  "contact.website": Globe,
  locations: MapPin,
  cost: Wallet,
  availability: Clock,
  profession: UserRound,
  specialties: UserRound,
  membership: Award,
  affiliations: Building2,
  licenses: BadgeCheck,
  services: Building2,
  channels: LifeBuoy,
};

function Section({ id, title, field, entity, children, languages }: {
  id?: string;
  title: string;
  field: string;
  entity: Provider | Organization | Resource;
  children: ReactNode;
  languages?: boolean;
}) {
  const I = FIELD_ICONS[field] ?? Info;
  return (
    <section className="profile-section" id={id} aria-label={title}>
      <FieldHeading title={title} icon={I}>
        <Provenance field={field} title={title} prov={entity.provenance ?? {}} profileUrls={entity.sourceProfileUrls ?? []} languages={languages ? entity.languages : undefined} />
      </FieldHeading>
      {children}
    </section>
  );
}

function TagList({ group, codes }: { group: Parameters<typeof label>[0]; codes: string[] }) {
  const { lang } = useI18n();
  return (
    <ul className="tag-list">
      {codes.map((c) => (
        <li key={c}>{label(group, c, lang)}</li>
      ))}
    </ul>
  );
}

function ListingStatus({ entity }: { entity: Provider | Organization | Resource }) {
  const { t } = useI18n();
  if (entity.record.isPlaceholder) {
    return (
      <p className="status-box status-sample">
        <Icon as={Info} size={18} />
        <span>{t("profile.sample")}</span>
      </p>
    );
  }
  if (entity.listing.consentStatus === "not_obtained") {
    return (
      <p className="status-box">
        <Icon as={Info} size={18} />
        <span>{t("profile.unclaimed")}</span>
      </p>
    );
  }
  return null;
}

function ContactButtons({ contact }: { contact: Contact }) {
  const { t } = useI18n();
  const any = contact.phones.length || contact.emails.length || contact.website || contact.bookingUrl || contact.socials.length;
  if (!any) return <p>{t("profile.contactNone")}</p>;
  return (
    <ul className="contact-list">
      {contact.bookingUrl && (
        <li>
          <a className="btn btn-primary" href={contact.bookingUrl} target="_blank" rel="noreferrer noopener">
            <Icon as={CalendarCheck} size={18} />
            {t("profile.book")}
          </a>
        </li>
      )}
      {contact.phones.map((p) => (
        <li key={p}>
          <a className="btn btn-secondary" href={telHref(p)}>
            <Icon as={Phone} size={18} />
            {t("profile.call", { number: prettyPhone(p) })}
          </a>
        </li>
      ))}
      {contact.emails.map((e) => (
        <li key={e}>
          <a className="btn btn-secondary" href={`mailto:${e}`}>
            <Icon as={Mail} size={18} />
            {t("profile.email", { address: e })}
          </a>
        </li>
      ))}
      {contact.website && (
        <li>
          <a className="btn btn-secondary" href={contact.website} target="_blank" rel="noreferrer noopener">
            <Icon as={Globe} size={18} />
            {t("profile.website")}
          </a>
        </li>
      )}
      {contact.socials.map((s) => (
        <li key={s}>
          <a className="btn btn-secondary" href={s} target="_blank" rel="noreferrer noopener">
            <Icon as={Share2} size={18} />
            {t("profile.social")}
          </a>
        </li>
      ))}
    </ul>
  );
}

function Locations({ locations, onlineOnly }: { locations: Location[]; onlineOnly?: boolean }) {
  const { t } = useI18n();
  if (!locations.length) return <p>{onlineOnly ? t("profile.onlineOnly") : t("common.notKnown")}</p>;
  return (
    <ul className="plain-list">
      {locations.map((l, i) => (
        <li key={i}>
          {l.label && <strong>{l.label}</strong>}
          {l.street && <span className="addr">{l.street}</span>}
          <span className="addr">{placeLine(l)}</span>
          {!l.street && <Badge kind="info">{t("card.noAddress")}</Badge>}
        </li>
      ))}
    </ul>
  );
}

function Hours({ entity }: { entity: Provider | Organization }) {
  const { t, locale } = useI18n();
  const zone = useMemo(visitorZone, []);
  const av = entity.availability;
  if (!av?.weekly?.length || !av.timezone) return null;
  const now = DateTime.now();
  const slots = av.weekly
    .map((s) => nextSlot({ ...av, weekly: [s] }, zone, now))
    .filter((x): x is NonNullable<typeof x> => !!x)
    .sort((a, b) => a.start.toMillis() - b.start.toMillis());
  return (
    <Section title={t("profile.hours")} field="availability" entity={entity}>
      <ul className="plain-list">
        {slots.map((o, i) => (
          <li key={i}>{formatSlot(o, locale, t("common.to"))}</li>
        ))}
      </ul>
      <p className="help">{t("profile.hoursZone", { zone, date: formatDate(av.asOf, locale) || t("common.notKnown") })}</p>
    </Section>
  );
}

function Sources({ entity }: { entity: Provider | Organization | Resource }) {
  const { t, locale } = useI18n();
  const ids = entity.record.sourceIds;
  return (
    <section className="profile-section sources-section" id="sources" aria-labelledby="sources-title">
      <div className="field-head">
        <h2 id="sources-title" className="field-heading">
          <span className="title-icon">
            <Icon as={FileText} size={17} />
          </span>
          {t("profile.sources")}
        </h2>
      </div>
      <ul className="plain-list">
        {ids.map((sid) => {
          const urls = (entity.sourceProfileUrls ?? []).filter((u) => u.sourceId === sid).map((u) => u.url);
          const home = sourceUrl(sid);
          return (
            <li key={sid}>
              <strong>{sourceName(sid)}</strong>
              {urls.length > 0
                ? urls.map((u) => (
                    <a key={u} className="src-link" href={u} target="_blank" rel="noreferrer noopener">
                      {u}
                      <Icon as={ExternalLink} size={13} />
                    </a>
                  ))
                : home && (
                    <a className="src-link" href={home} target="_blank" rel="noreferrer noopener">
                      {home}
                    </a>
                  )}
            </li>
          );
        })}
      </ul>
      {entity.record.lastSourceUpdate && <p>{t("profile.lastUpdate", { date: formatDate(entity.record.lastSourceUpdate, locale) })}</p>}
      {entity.record.lastVerified && <p>{t("profile.lastVerified", { date: formatDate(entity.record.lastVerified, locale) })}</p>}
      <h3>{t("profile.consent")}</h3>
      <p className="consent-note">
        <Icon as={ShieldAlert} size={16} />
        <span>{entity.listing.consentNote}</span>
      </p>
    </section>
  );
}

function NotFoundListing() {
  const { t } = useI18n();
  return (
    <div className="page">
      <BackLink />
      <p role="alert">{t("profile.notFound")}</p>
    </div>
  );
}

function Header({ entity, subtitle, icon, tone }: { entity: Provider | Organization | Resource; subtitle: string; icon?: LucideIcon; tone: "person" | "org" | "group" }) {
  const { t } = useI18n();
  const flags = entity.record.flags ?? [];
  const place = "locations" in entity && entity.locations?.[0] ? placeLine(entity.locations[0]) : null;
  return (
    <>
      <BackLink />
      <div className="profile-hero">
        <Avatar name={entity.displayName} tone={tone} icon={icon} size="lg" />
        <div className="profile-hero-text">
          <h1>{entity.displayName}</h1>
          {subtitle && <p className="subtitle">{subtitle}</p>}
          {place && (
            <p className="hero-place">
              <Icon as={MapPin} size={15} />
              {place}
            </p>
          )}
          <p className="badges">
            {entity.record.isPlaceholder && <Badge kind="sample">{t("card.sample")}</Badge>}
            {flags.includes("LANGUAGE_UNVERIFIED") && <Badge kind="warn">{t("card.langUnverified")}</Badge>}
          </p>
        </div>
      </div>
      <ListingStatus entity={entity} />
    </>
  );
}

function LanguagesSection({ entity }: { entity: Provider | Organization | Resource }) {
  const { t } = useI18n();
  return (
    <Section title={t("profile.languages")} field="languages" entity={entity} languages>
      {entity.languages.length ? <LanguageChips entries={entity.languages} /> : <p>{t("profile.languagesNone")}</p>}
      <p className="help">{t("ev.legend")}</p>
    </Section>
  );
}

// ----------------------------------------------------------------------------- provider
function ProviderView({ p, data }: { p: Provider; data: DirectoryData }) {
  const { t, lang } = useI18n();
  const about = professionAbout(p.profession, lang);
  const subtitle = [label("professions", p.profession, lang), p.credentials.join(", ")].filter(Boolean).join(", ");
  const phLicensed = p.licenses.some((l) => l.jurisdiction === "PH") ||
    (!p.licenses.some((l) => l.jurisdiction.startsWith("US-")) && p.locations.some((l) => l.country.code === "PH"));
  const contactField = p.contact.phones.length ? "contact.phones" : p.contact.emails.length ? "contact.emails" : "contact.website";
  return (
    <div className="page profile">
      <Header entity={p} subtitle={subtitle} tone="person" />
      {phLicensed && (
        <p className="status-box status-license">
          <Icon as={ShieldAlert} size={18} />
          <span>{t("profile.phLicensed")}</span>
        </p>
      )}
      <LanguagesSection entity={p} />
      <Section title={t("profile.contact")} field={contactField} entity={p}>
        <ContactButtons contact={p.contact} />
      </Section>
      <Section title={t("profile.locations")} field="locations" entity={p}>
        <Locations locations={p.locations} onlineOnly={p.onlineOnly} />
      </Section>
      {(p.cost.amountMin != null || p.cost.free || p.cost.slidingScale || p.cost.insuranceAccepted.length > 0) && (
        <Section title={t("profile.fees")} field="cost" entity={p}>
          <p>
            <FeeLine cost={p.cost} />
          </p>
          {p.cost.insuranceAccepted.length > 0 && <p>{t("profile.insurance", { list: p.cost.insuranceAccepted.join(", ") })}</p>}
          {p.cost.currency && p.cost.currency !== "USD" && <p className="help">{t("fee.rateNote", { date: RATE_DATE })}</p>}
        </Section>
      )}
      <Hours entity={p} />
      <Section title={t("profile.about")} field="profession" entity={p}>
        {about && <p>{about}</p>}
        {p.description && <p>{p.description}</p>}
        {p.acceptingNewClients === true && <p>{t("profile.accepting")}</p>}
        {p.formats.length > 0 && (
          <>
            <h3>{t("profile.formats")}</h3>
            <TagList group="formats" codes={p.formats} />
          </>
        )}
        {p.specialties.length > 0 && (
          <>
            <h3>{t("profile.specialties")}</h3>
            <TagList group="specialties" codes={p.specialties} />
          </>
        )}
        {p.concerns.length > 0 && (
          <>
            <h3>{t("profile.concerns")}</h3>
            <TagList group="concerns" codes={p.concerns} />
          </>
        )}
        {p.populations.length > 0 && (
          <>
            <h3>{t("profile.populations")}</h3>
            <TagList group="populations" codes={p.populations} />
          </>
        )}
        {p.approaches.length > 0 && (
          <>
            <h3>{t("profile.approaches")}</h3>
            <TagList group="approaches" codes={p.approaches} />
          </>
        )}
      </Section>
      {p.membership.length > 0 && (
        <Section title={t("profile.memberships")} field="membership" entity={p}>
          <ul className="plain-list">
            {p.membership.map((m, i) => (
              <li key={i}>
                {m.body}
                {m.tier ? `: ${m.tier}` : ""}
                {m.since ? ` (${m.since})` : ""}
              </li>
            ))}
          </ul>
        </Section>
      )}
      {p.affiliations.length > 0 && (
        <Section title={t("profile.affiliations")} field="affiliations" entity={p}>
          <ul className="plain-list">
            {p.affiliations.map((a) => {
              const org = data.byId.get(a.organizationId);
              const name = org?.displayName ?? a.name ?? a.organizationId;
              return <li key={a.organizationId}>{org ? <Link to={`/o/${a.organizationId}`}>{name}</Link> : name}</li>;
            })}
          </ul>
        </Section>
      )}
      {p.licenses.length > 0 && (
        <Section title={t("profile.licenses")} field="licenses" entity={p}>
          <ul className="plain-list">
            {p.licenses.map((l, i) => (
              <li key={i}>
                {jurisdictionName(l.jurisdiction)}
                {l.type ? `: ${l.type}` : ""}
                {l.number ? ` ${l.number}` : ""}
              </li>
            ))}
          </ul>
        </Section>
      )}
      <Sources entity={p} />
      {!p.record.isPlaceholder && <Feedback entityId={p.id} />}
    </div>
  );
}

// ----------------------------------------------------------------------------- organization
function OrganizationView({ o, data }: { o: Organization; data: DirectoryData }) {
  const { t, lang } = useI18n();
  const people = o.providerIds.map((id) => data.byId.get(id)).filter((x): x is Provider => !!x);
  const contactField = o.contact.phones.length ? "contact.phones" : o.contact.emails.length ? "contact.emails" : "contact.website";
  return (
    <div className="page profile">
      <Header
        entity={o}
        subtitle={[label("org_kinds", o.kind, lang), label("classification", o.classification, lang)].filter(Boolean).join(", ")}
        tone="org"
        icon={ORG_ICONS[o.kind ?? ""] ?? Building2}
      />
      <LanguagesSection entity={o} />
      <Section title={t("profile.contact")} field={contactField} entity={o}>
        <ContactButtons contact={o.contact} />
      </Section>
      <Section title={t("profile.locations")} field="locations" entity={o}>
        <Locations locations={o.locations} onlineOnly={o.onlineOnly} />
      </Section>
      {(o.services.length > 0 || o.delivery || o.payment.length > 0 || o.mhpssLevel) && (
        <Section title={t("profile.services")} field="services" entity={o}>
          {o.services.length > 0 && <TagList group="services" codes={o.services} />}
          {o.delivery && (
            <p>
              {t("profile.delivery")}: {label("delivery", o.delivery, lang)}
            </p>
          )}
          {o.payment.length > 0 && (
            <p>
              {t("profile.payment")}: {o.payment.map((x) => label("payment", x, lang)).join(", ")}
            </p>
          )}
          {o.mhpssLevel && (
            <p>
              {t("profile.mhpss")}: {t(`mhpss.${o.mhpssLevel}` as Key)}
            </p>
          )}
        </Section>
      )}
      {(o.specialties.length > 0 || o.inclusivityTags.length > 0 || o.approaches.length > 0) && (
        <Section title={t("profile.about")} field="specialties" entity={o}>
          {o.description && <p>{o.description}</p>}
          {o.specialties.length > 0 && (
            <>
              <h3>{t("profile.specialties")}</h3>
              <TagList group="specialties" codes={o.specialties} />
            </>
          )}
          {o.approaches.length > 0 && (
            <>
              <h3>{t("profile.approaches")}</h3>
              <TagList group="approaches" codes={o.approaches} />
            </>
          )}
          {o.inclusivityTags.length > 0 && (
            <>
              <h3>{t("profile.inclusivity")}</h3>
              <TagList group="inclusivity" codes={o.inclusivityTags} />
            </>
          )}
        </Section>
      )}
      <Hours entity={o} />
      {people.length > 0 && (
        <section className="profile-section">
          <div className="field-head">
            <h2 className="field-heading">
              <span className="title-icon">
                <Icon as={Users} size={17} />
              </span>
              {t("profile.people")}
            </h2>
          </div>
          <ul className="plain-list">
            {people.map((p) => (
              <li key={p.id}>
                <Link to={`/p/${p.id}`}>{p.displayName}</Link>
                {p.profession ? `, ${label("professions", p.profession, lang)}` : ""}
              </li>
            ))}
          </ul>
        </section>
      )}
      <Sources entity={o} />
      {!o.record.isPlaceholder && <Feedback entityId={o.id} />}
    </div>
  );
}

// ----------------------------------------------------------------------------- resource
export function channelHref(c: Channel): string | null {
  const digits = c.value.replace(/[^+\d]/g, "");
  switch (c.type) {
    case "call":
    case "videophone":
      return digits ? `tel:${digits}` : null;
    case "text":
      return digits ? `sms:${digits}` : null;
    case "chat":
    case "website":
      return /^https?:/.test(c.value) ? c.value : null;
  }
}

const CHANNEL_ICONS: Record<Channel["type"], LucideIcon> = {
  call: Phone,
  text: MessageSquareText,
  chat: MessagesSquare,
  videophone: Video,
  website: Globe,
};

export function ChannelList({ channels }: { channels: Channel[] }) {
  const { t, lang } = useI18n();
  return (
    <ul className="channel-list">
      {channels.map((c, i) => {
        const href = channelHref(c);
        const value = c.type === "call" || c.type === "text" || c.type === "videophone" ? (c.value.startsWith("+") ? prettyPhone(c.value) : c.value) : c.value;
        const text = t(`channel.${c.type}` as Key, { value });
        return (
          <li key={i}>
            {href ? (
              <a className="btn btn-secondary" href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer noopener">
                <Icon as={CHANNEL_ICONS[c.type] ?? Phone} size={17} />
                {text}
              </a>
            ) : (
              <span>{text}</span>
            )}
            {c.hours && <span className="channel-meta">{t("resources.hours", { hours: c.hours })}</span>}
            {c.languages?.length > 0 && (
              <span className="channel-meta">{t("resources.languages", { list: c.languages.map((x) => languageLabel(x, lang)).join(", ") })}</span>
            )}
            {c.notes && <span className="channel-meta">{c.notes}</span>}
          </li>
        );
      })}
    </ul>
  );
}

function ResourceView({ r }: { r: Resource }) {
  const { t, locale } = useI18n();
  return (
    <div className="page profile">
      <Header entity={r} subtitle={r.kind === "support_group" ? t("card.supportGroup") : ""} tone="group" icon={r.kind === "support_group" ? Users : LifeBuoy} />
      {r.description && <p className="lead">{r.description}</p>}
      {r.audience && (
        <p>
          {t("profile.audience")}: {r.audience}
        </p>
      )}
      <Section title={t("profile.channels")} field="channels" entity={r}>
        <ChannelList channels={r.channels} />
        {r.verifiedAt && <p className="help">{t("resources.verified", { date: formatDate(r.verifiedAt, locale) })}</p>}
      </Section>
      {r.languages.length > 0 && <LanguagesSection entity={r} />}
      <Sources entity={r} />
    </div>
  );
}

// ----------------------------------------------------------------------------- routes
export function ProviderPage() {
  const { id } = useParams();
  return (
    <WithData>
      {(data) => {
        const p = data.providers.find((x) => x.id === id);
        return p ? <ProviderView p={p} data={data} /> : <NotFoundListing />;
      }}
    </WithData>
  );
}

export function OrganizationPage() {
  const { id } = useParams();
  return (
    <WithData>
      {(data) => {
        const o = data.organizations.find((x) => x.id === id);
        return o ? <OrganizationView o={o} data={data} /> : <NotFoundListing />;
      }}
    </WithData>
  );
}

export function ResourcePage() {
  const { id } = useParams();
  return (
    <WithData>
      {(data) => {
        const r = data.resources.find((x) => x.id === id);
        return r ? <ResourceView r={r} /> : <NotFoundListing />;
      }}
    </WithData>
  );
}

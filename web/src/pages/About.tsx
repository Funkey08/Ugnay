import { BookOpen, Database, FileText, FlaskConical, Handshake, Languages, Lock, Mail, ScrollText } from "lucide-react";
import { useI18n, type Key } from "../i18n";
import { useDirectory } from "../data/DataContext";
import { formatDate } from "../components/common";
import { LogoMark } from "../components/Brand";
import { Icon, type LucideIcon } from "../components/icons";
import { SOURCES } from "../vocab";

// An empty value in .env counts as not set.
const CORRECTIONS_EMAIL: string | undefined = import.meta.env.VITE_CORRECTIONS_EMAIL?.trim() || undefined;

export function About() {
  const { t, locale } = useI18n();
  const state = useDirectory();
  const meta = state.status === "ready" ? state.data.meta : null;
  const sections: [Key, Key, LucideIcon][] = [
    ["about.what.title", "about.what.body", BookOpen],
    ["about.how.title", "about.how.body", Database],
    ["about.consent.title", "about.consent.body", Handshake],
    ["about.samples.title", "about.samples.body", FlaskConical],
    ["about.languages.title", "about.languages.body", Languages],
    ["about.licensing.title", "about.licensing.body", ScrollText],
    ["about.privacy.title", "about.privacy.body", Lock],
  ];
  const sources = Object.entries(SOURCES).filter(([, s]) => s.kind !== "internal");
  return (
    <div className="page about">
      <header className="page-head about-head">
        <LogoMark size={64} />
        <h1>{t("about.title")}</h1>
      </header>
      <div className="about-grid">
        {sections.map(([h, b, I]) => (
          <section key={h} className="about-card">
            <h2>
              <span className="title-icon">
                <Icon as={I} size={18} />
              </span>
              {t(h)}
            </h2>
            <p>{t(b)}</p>
          </section>
        ))}
        <section className="about-card">
          <h2>
            <span className="title-icon">
              <Icon as={Mail} size={18} />
            </span>
            {t("about.correct.title")}
          </h2>
          <p>{t("about.correct.body", { email: CORRECTIONS_EMAIL || t("about.correct.noEmail") })}</p>
        </section>
      </div>
      <section className="about-sources">
        <h2>
          <span className="title-icon">
            <Icon as={FileText} size={18} />
          </span>
          {t("about.sources.title")}
        </h2>
        {meta && (
          <p>
            {t("about.totals", {
              date: formatDate(meta.builtAt, locale),
              providers: (meta.published?.provider ?? 0) - (meta.placeholders ?? 0),
              organizations: meta.published?.organization ?? 0,
              resources: meta.published?.resource ?? 0,
            })}
          </p>
        )}
        <ul className="source-list">
          {sources.map(([id, s]) => (
            <li key={id}>
              {s.url ? (
                <a href={s.url} target="_blank" rel="noreferrer noopener">
                  {s.name}
                </a>
              ) : (
                s.name
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

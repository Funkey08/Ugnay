import { useI18n } from "../i18n";
import { useDirectory } from "../data/DataContext";
import { formatDate } from "../components/common";
import { SOURCES } from "../vocab";

const CORRECTIONS_EMAIL: string | undefined = import.meta.env.VITE_CORRECTIONS_EMAIL;

export function About() {
  const { t, locale } = useI18n();
  const state = useDirectory();
  const meta = state.status === "ready" ? state.data.meta : null;
  const sections: [string, string][] = [
    ["about.what.title", "about.what.body"],
    ["about.how.title", "about.how.body"],
    ["about.consent.title", "about.consent.body"],
    ["about.samples.title", "about.samples.body"],
    ["about.languages.title", "about.languages.body"],
    ["about.licensing.title", "about.licensing.body"],
    ["about.privacy.title", "about.privacy.body"],
  ];
  const sources = Object.entries(SOURCES).filter(([, s]) => s.kind !== "internal");
  return (
    <div className="page about">
      <h1>{t("about.title")}</h1>
      {sections.map(([h, b]) => (
        <section key={h}>
          <h2>{t(h as never)}</h2>
          <p>{t(b as never)}</p>
        </section>
      ))}
      <section>
        <h2>{t("about.correct.title")}</h2>
        <p>{t("about.correct.body", { email: CORRECTIONS_EMAIL ?? t("about.correct.noEmail") })}</p>
      </section>
      <section>
        <h2>{t("about.sources.title")}</h2>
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
        <ul className="plain-list">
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

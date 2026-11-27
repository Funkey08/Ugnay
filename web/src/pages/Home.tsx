import { Link } from "react-router-dom";
import { ArrowRight, Clock, Compass, Info, LifeBuoy, Lock, Search, ShieldCheck } from "lucide-react";
import { useI18n } from "../i18n";
import { useDirectory } from "../data/DataContext";
import { FlagPH, FlagUS, LogoMark } from "../components/Brand";
import { Icon } from "../components/icons";
import { FILTER_LANGUAGES } from "../vocab";

// "Hello" or "good day" in languages the directory covers. Decorative; each carries its language tag.
const GREETINGS: { text: string; lang: string; name: string }[] = [
  { text: "Kumusta ka?", lang: "tl", name: "Tagalog" },
  { text: "Naimbag nga aldaw", lang: "ilo", name: "Ilocano" },
  { text: "Maayong adlaw", lang: "ceb", name: "Cebuano" },
  { text: "Mayap a aldo", lang: "pam", name: "Kapampangan" },
  { text: "Maupay nga adlaw", lang: "war", name: "Waray" },
  { text: "Marhay na aldaw", lang: "bcl", name: "Bikol" },
  { text: "Hello", lang: "en", name: "English" },
];

function HeroArt() {
  const { t } = useI18n();
  return (
    <div className="hero-art" role="img" aria-label={t("home.greetings")}>
      <div className="hero-glow" />
      <LogoMark size={230} spin className="hero-mark" />
      {GREETINGS.map((g, i) => (
        <span key={g.lang} className={`bubble bubble-${i + 1}`} lang={g.lang} aria-hidden="true">
          <span className="bubble-text">{g.text}</span>
          <span className="bubble-lang">{g.name}</span>
        </span>
      ))}
    </div>
  );
}

export function Home() {
  const { t, lang } = useI18n();
  const state = useDirectory();
  const counts =
    state.status === "ready"
      ? {
          providers: state.data.providers.filter((p) => !p.record.isPlaceholder).length,
          organizations: state.data.organizations.length,
        }
      : null;
  const facts = [
    { icon: ShieldCheck, title: t("home.fact.honest.title"), body: t("home.fact.honest.body") },
    { icon: Lock, title: t("home.fact.private.title"), body: t("home.fact.private.body") },
    { icon: LifeBuoy, title: t("home.fact.crisis.title"), body: t("home.fact.crisis.body"), to: "/crisis" },
  ];
  return (
    <div className="page home">
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">
            <FlagPH width={22} />
            <FlagUS width={22} />
            <span>{t("home.eyebrow")}</span>
          </p>
          <h1>{t("home.title")}</h1>
          <p className="lead">{t("home.intro")}</p>
          <div className="doors">
            <Link to="/guide" className="door door-guide">
              <span className="door-icon">
                <Icon as={Compass} size={24} />
              </span>
              <span className="door-text">
                <span className="door-title">{t("home.guide.title")}</span>
                <span className="door-body">{t("home.guide.body")}</span>
                <span className="door-meta">
                  <Icon as={Clock} size={14} /> {t("home.guide.time")}
                </span>
              </span>
              <Icon as={ArrowRight} size={20} className="door-arrow" />
            </Link>
            <Link to="/browse" className="door door-browse">
              <span className="door-icon">
                <Icon as={Search} size={24} />
              </span>
              <span className="door-text">
                <span className="door-title">{t("home.cta.browse")}</span>
                <span className="door-body">{t("home.browse.body")}</span>
              </span>
              <Icon as={ArrowRight} size={20} className="door-arrow" />
            </Link>
          </div>
        </div>
        <HeroArt />
      </section>

      <section className="home-langs" aria-labelledby="home-langs-title">
        <h2 id="home-langs-title">{t("home.langs.title")}</h2>
        <p className="section-lead">{t("home.langs.body")}</p>
        <ul className="lang-pills">
          {FILTER_LANGUAGES.map((l) => (
            <li key={l.code}>
              <Link to={`/browse?lang=${l.code}`} className="lang-pill">
                {lang === "tl" ? l.tl : l.en}
                <Icon as={ArrowRight} size={14} className="pill-arrow" />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="home-facts" aria-labelledby="home-facts-title">
        <h2 id="home-facts-title">{t("home.facts.title")}</h2>
        <ul className="facts">
          {facts.map((f) => (
            <li key={f.title} className="fact">
              <span className="fact-icon">
                <Icon as={f.icon} size={22} />
              </span>
              <div>
                <h3>{f.to ? <Link to={f.to}>{f.title}</Link> : f.title}</h3>
                <p>{f.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="home-note" aria-label={t("about.samples.title")}>
        <Icon as={Info} size={20} className="note-icon" />
        <div>
          {counts && <p className="home-counts">{t("home.counts", counts)}</p>}
          <p>{t("home.samples")}</p>
        </div>
      </section>
    </div>
  );
}

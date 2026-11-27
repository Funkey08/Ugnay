import { lazy, Suspense, useEffect, useState } from "react";
import { BrowserRouter, Link, NavLink, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { BookHeart, Compass, Info, LifeBuoy, Phone, Search } from "lucide-react";
import { I18nProvider, TAGALOG_IS_DRAFT, useI18n } from "./i18n";
import { DataProvider } from "./data/DataContext";
import { CrisisStrip } from "./components/common";
import { FlagPH, FlagUS, LogoMark } from "./components/Brand";
import { Icon } from "./components/icons";
import { Home } from "./pages/Home";
import { Browse } from "./pages/Browse";
import { ProviderPage, OrganizationPage, ResourcePage } from "./pages/Profiles";
import { Resources } from "./pages/Resources";
import { Crisis } from "./pages/Crisis";
import { About } from "./pages/About";
import { Guide } from "./pages/Guide";
import { Navigator } from "./pages/Navigator";
import { NotFound } from "./pages/NotFound";

const Review = lazy(() => import("./review/Review"));

/** Site language switch: a two-way segmented control with flags and a sliding highlight. */
function LangSwitch() {
  const { lang, setLang, t } = useI18n();
  return (
    <div className="lang-switch" role="group" aria-label={t("lang.label")} data-active={lang}>
      <span className="lang-thumb" aria-hidden="true" />
      <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")}>
        <FlagUS width={20} />
        <span aria-hidden="true">EN</span>
        <span className="sr-only">EN {t("lang.en")}</span>
      </button>
      <button type="button" aria-pressed={lang === "tl"} onClick={() => setLang("tl")}>
        <FlagPH width={20} />
        <span aria-hidden="true">TL</span>
        <span className="sr-only">TL {t("lang.tl")}</span>
      </button>
    </div>
  );
}

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1));
      if (el) {
        el.scrollIntoView();
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

function useScrolled(): boolean {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 4);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return scrolled;
}

function Layout() {
  const { t, lang } = useI18n();
  const { pathname } = useLocation();
  const scrolled = useScrolled();
  // Each page fades in when the address changes. The review console keeps one key so its sign-in
  // state survives moving between its tabs. Changing the site language replays the fade without
  // remounting (the animation name alternates), so answers in Help me choose are kept.
  const pageKey = pathname.startsWith("/review") ? "/review" : pathname;
  const nav: [string, string, typeof Compass][] = [
    ["/guide", t("nav.guide"), Compass],
    ["/browse", t("nav.browse"), Search],
    ["/resources", t("nav.resources"), BookHeart],
    ["/crisis", t("nav.crisis"), LifeBuoy],
    ["/about", t("nav.about"), Info],
  ];
  return (
    <>
      <a className="skip-link" href="#main">
        {t("skip")}
      </a>
      <CrisisStrip />
      <header className={`site-header ${scrolled ? "scrolled" : ""}`}>
        <div className="header-inner">
          <Link to="/" className="brand">
            <LogoMark size={38} className="brand-mark" />
            <span className="brand-name">{t("app.name")}</span>
            <span className="brand-tag">{t("app.prototype")}</span>
          </Link>
          <nav aria-label={t("nav.label")} className="site-nav">
            {nav.map(([to, text, I]) => (
              <NavLink key={to} to={to}>
                <Icon as={I} size={17} />
                <span>{text}</span>
              </NavLink>
            ))}
          </nav>
          <LangSwitch />
        </div>
        {lang === "tl" && TAGALOG_IS_DRAFT && (
          <p className="draft-note" role="note">
            {t("lang.draftNote")}
          </p>
        )}
      </header>
      <main id="main" tabIndex={-1}>
        <div key={pageKey} className="page-transition" style={{ animationName: lang === "tl" ? "page-in-a" : "page-in-b" }}>
          <Outlet />
        </div>
      </main>
      <footer className="site-footer">
        <div className="footer-inner">
          <div className="footer-brand">
            <Link to="/" className="footer-logo">
              <LogoMark size={40} tone="white" />
              <span>{t("app.name")}</span>
            </Link>
            <p>{t("app.tagline")}</p>
          </div>
          <nav className="footer-col" aria-labelledby="footer-explore">
            <h2 id="footer-explore">{t("footer.explore")}</h2>
            <Link to="/guide">{t("nav.guide")}</Link>
            <Link to="/browse">{t("nav.browse")}</Link>
            <Link to="/resources">{t("nav.resources")}</Link>
            <Link to="/about">{t("footer.about")}</Link>
          </nav>
          <nav className="footer-col" aria-labelledby="footer-help">
            <h2 id="footer-help">{t("footer.help")}</h2>
            <Link to="/crisis">{t("nav.crisis")}</Link>
            <a href="tel:988">
              <Icon as={Phone} size={15} /> {t("crisis.call988")}
            </a>
            <a href="tel:911">
              <Icon as={Phone} size={15} /> {t("crisis.call911")}
            </a>
          </nav>
        </div>
        <div className="footer-fine">
          <p>
            <strong>{t("footer.notEmergency")}</strong> {t("footer.prototype")}
          </p>
          <p className="footer-links">
            <Link to="/review">{t("footer.review")}</Link>
          </p>
        </div>
      </footer>
    </>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <DataProvider>
        <BrowserRouter>
          <ScrollToTop />
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Home />} />
              <Route path="guide" element={<Guide />} />
              <Route path="browse" element={<Browse />} />
              <Route path="p/:id" element={<ProviderPage />} />
              <Route path="o/:id" element={<OrganizationPage />} />
              <Route path="r/:id" element={<ResourcePage />} />
              <Route path="resources" element={<Resources />} />
              <Route path="crisis" element={<Crisis />} />
              <Route path="about" element={<About />} />
              <Route path="talk-to-a-person" element={<Navigator />} />
              <Route
                path="review/*"
                element={
                  <Suspense fallback={<p role="status">Loading</p>}>
                    <Review />
                  </Suspense>
                }
              />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </DataProvider>
    </I18nProvider>
  );
}

import { lazy, Suspense } from "react";
import { BrowserRouter, Link, NavLink, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { useEffect } from "react";
import { I18nProvider, TAGALOG_IS_DRAFT, useI18n } from "./i18n";
import { DataProvider } from "./data/DataContext";
import { CrisisStrip } from "./components/common";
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

function LangToggle() {
  const { lang, setLang, t } = useI18n();
  return (
    <div className="lang-toggle" role="group" aria-label={t("lang.label")}>
      <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")}>
        EN<span className="sr-only"> {t("lang.en")}</span>
      </button>
      <button type="button" aria-pressed={lang === "tl"} onClick={() => setLang("tl")}>
        TL<span className="sr-only"> {t("lang.tl")}</span>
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

function Layout() {
  const { t, lang } = useI18n();
  return (
    <>
      <a className="skip-link" href="#main">
        {t("skip")}
      </a>
      <CrisisStrip />
      <header className="site-header">
        <div className="header-inner">
          <Link to="/" className="brand">
            <span className="brand-mark" aria-hidden="true" />
            <span className="brand-name">{t("app.name")}</span>
            <span className="brand-tag">{t("app.prototype")}</span>
          </Link>
          <LangToggle />
        </div>
        <nav aria-label={t("nav.label")} className="site-nav">
          <NavLink to="/guide">{t("nav.guide")}</NavLink>
          <NavLink to="/browse">{t("nav.browse")}</NavLink>
          <NavLink to="/resources">{t("nav.resources")}</NavLink>
          <NavLink to="/crisis">{t("nav.crisis")}</NavLink>
          <NavLink to="/about">{t("nav.about")}</NavLink>
        </nav>
        {lang === "tl" && TAGALOG_IS_DRAFT && (
          <p className="draft-note" role="note">
            {t("lang.draftNote")}
          </p>
        )}
      </header>
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
      <footer className="site-footer">
        <p>{t("footer.prototype")}</p>
        <p>
          <strong>{t("footer.notEmergency")}</strong>
        </p>
        <p className="footer-links">
          <Link to="/about">{t("footer.about")}</Link>
          <Link to="/review">{t("footer.review")}</Link>
        </p>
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

import { Link } from "react-router-dom";
import { useI18n } from "../i18n";
import { useDirectory } from "../data/DataContext";

export function Home() {
  const { t } = useI18n();
  const state = useDirectory();
  const counts =
    state.status === "ready"
      ? {
          providers: state.data.providers.filter((p) => !p.record.isPlaceholder).length,
          organizations: state.data.organizations.length,
        }
      : null;
  return (
    <div className="page home">
      <h1>{t("home.title")}</h1>
      <p className="lead">{t("home.intro")}</p>
      <div className="doors">
        <Link to="/guide" className="door door-guide">
          <span className="door-title">{t("home.guide.title")}</span>
          <span className="door-body">{t("home.guide.body")}</span>
        </Link>
        <Link to="/browse" className="door door-browse">
          <span className="door-title">{t("home.browse.title")}</span>
          <span className="door-body">{t("home.browse.body")}</span>
        </Link>
      </div>
      {counts && <p className="muted">{t("home.counts", counts)}</p>}
      <p className="note">{t("home.samples")}</p>
    </div>
  );
}

import { Link } from "react-router-dom";
import { useI18n } from "../i18n";
import features from "../../../config/features.json";

/** Placeholder for the navigator call-back service. Behind a feature flag that is off; it collects nothing. */
export function Navigator() {
  const { t } = useI18n();
  return (
    <div className="page">
      <h1>{t("navigator.title")}</h1>
      <p className="lead">{t("navigator.body")}</p>
      {features.navigatorRequests ? null : (
        <p>
          {t("navigator.meanwhile")} <Link to="/guide">{t("nav.guide")}</Link>, <Link to="/browse">{t("nav.browse")}</Link>,{" "}
          <Link to="/crisis">{t("nav.crisis")}</Link>
        </p>
      )}
    </div>
  );
}

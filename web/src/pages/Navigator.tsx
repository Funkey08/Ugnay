import { Link } from "react-router-dom";
import { Compass, Headset, LifeBuoy, Search } from "lucide-react";
import { useI18n } from "../i18n";
import { Icon } from "../components/icons";
import features from "../../../config/features.json";

/** Placeholder for the navigator call-back service. Behind a feature flag that is off; it collects nothing. */
export function Navigator() {
  const { t } = useI18n();
  return (
    <div className="page center-page">
      <span className="hero-icon" aria-hidden="true">
        <Icon as={Headset} size={34} />
      </span>
      <h1>{t("navigator.title")}</h1>
      <p className="lead">{t("navigator.body")}</p>
      {features.navigatorRequests ? null : (
        <>
          <p>{t("navigator.meanwhile")}</p>
          <p className="button-row">
            <Link className="btn btn-primary" to="/guide">
              <Icon as={Compass} size={18} />
              {t("nav.guide")}
            </Link>
            <Link className="btn btn-secondary" to="/browse">
              <Icon as={Search} size={18} />
              {t("nav.browse")}
            </Link>
            <Link className="btn btn-secondary" to="/crisis">
              <Icon as={LifeBuoy} size={18} />
              {t("nav.crisis")}
            </Link>
          </p>
        </>
      )}
    </div>
  );
}

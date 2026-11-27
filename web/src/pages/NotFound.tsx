import { Link } from "react-router-dom";
import { Compass } from "lucide-react";
import { useI18n } from "../i18n";
import { LogoMark } from "../components/Brand";
import { Icon } from "../components/icons";

export function NotFound() {
  const { t } = useI18n();
  return (
    <div className="page center-page">
      <LogoMark size={72} />
      <h1>{t("notFound.title")}</h1>
      <p className="lead">{t("notFound.body")}</p>
      <p>
        <Link className="btn btn-primary" to="/">
          <Icon as={Compass} size={18} />
          {t("nav.home")}
        </Link>
      </p>
    </div>
  );
}

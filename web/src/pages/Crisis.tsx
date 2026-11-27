import { Ear, MessageSquareText, MessagesSquare, Phone, PhoneCall, Siren } from "lucide-react";
import { useI18n } from "../i18n";
import { FlagPH, FlagUS } from "../components/Brand";
import { Icon } from "../components/icons";

// Kept static so it works even when the directory cannot load. Checked November 2026:
// https://www.samhsa.gov/mental-health/988/faqs, https://988lifeline.org/interpretation-services/tagalog/,
// https://mentalhealthph.org/help/
export function Crisis() {
  const { t } = useI18n();
  return (
    <div className="page crisis">
      <header className="page-head">
        <h1>{t("crisis.title")}</h1>
        <p className="lead">{t("crisis.lead")}</p>
      </header>

      <section className="crisis-card crisis-911" aria-labelledby="c911">
        <h2 id="c911" className="section-title">
          <span className="title-icon title-icon-red">
            <Icon as={Siren} size={19} />
          </span>
          {t("crisis.911.title")}
        </h2>
        <p>{t("crisis.911.body")}</p>
        <a className="btn btn-crisis big" href="tel:911">
          <Icon as={PhoneCall} size={20} />
          {t("crisis.call911")}
        </a>
      </section>

      <section className="crisis-card" aria-labelledby="c988">
        <h2 id="c988" className="section-title">
          <FlagUS width={28} />
          {t("crisis.988.title")}
        </h2>
        <p>{t("crisis.988.body")}</p>
        <div className="crisis-buttons">
          <a className="btn btn-crisis big" href="tel:988">
            <Icon as={Phone} size={20} />
            {t("crisis.call988")}
          </a>
          <a className="btn btn-crisis big" href="sms:988">
            <Icon as={MessageSquareText} size={20} />
            {t("crisis.text988")}
          </a>
          <a className="btn btn-secondary big" href="https://988lifeline.org/chat/" target="_blank" rel="noreferrer noopener">
            <Icon as={MessagesSquare} size={20} />
            {t("crisis.chat988")}
          </a>
        </div>
        <ul className="icon-list">
          <li>
            <FlagPH width={22} />
            <strong>{t("crisis.988.tagalog")}</strong>
          </li>
          <li>
            <Icon as={MessagesSquare} size={18} />
            <span>{t("crisis.988.interpreters")}</span>
          </li>
          <li>
            <Icon as={Ear} size={18} />
            <span>{t("crisis.988.deaf")}</span>
          </li>
        </ul>
      </section>

      <section className="crisis-card" aria-labelledby="cph">
        <h2 id="cph" className="section-title">
          <FlagPH width={28} />
          {t("crisis.ph.title")}
        </h2>
        <p>{t("crisis.ph.body")}</p>
        <div className="crisis-buttons">
          <a className="btn btn-secondary" href="tel:+639178998727">
            <Icon as={Phone} size={18} />
            +63 917 899 8727
          </a>
          <a className="btn btn-secondary" href="tel:+63279898727">
            <Icon as={Phone} size={18} />
            +63 2 7989 8727
          </a>
          <a className="btn btn-secondary" href="tel:1553">
            <Icon as={Phone} size={18} />
            1553
          </a>
        </div>
        <p className="help">{t("crisis.ph.landline")}</p>
      </section>
      <p className="help">{t("crisis.sources")}</p>
    </div>
  );
}

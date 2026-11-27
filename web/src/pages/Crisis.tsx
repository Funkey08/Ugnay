import { useI18n } from "../i18n";

// Kept static so it works even when the directory cannot load. Checked November 2026:
// https://www.samhsa.gov/mental-health/988/faqs, https://988lifeline.org/interpretation-services/tagalog/,
// https://mentalhealthph.org/help/
export function Crisis() {
  const { t } = useI18n();
  return (
    <div className="page crisis">
      <h1>{t("crisis.title")}</h1>
      <p className="lead">{t("crisis.lead")}</p>

      <section className="crisis-card crisis-911" aria-labelledby="c911">
        <h2 id="c911">{t("crisis.911.title")}</h2>
        <p>{t("crisis.911.body")}</p>
        <a className="btn btn-crisis big" href="tel:911">
          {t("crisis.call911")}
        </a>
      </section>

      <section className="crisis-card" aria-labelledby="c988">
        <h2 id="c988">{t("crisis.988.title")}</h2>
        <p>{t("crisis.988.body")}</p>
        <div className="crisis-buttons">
          <a className="btn btn-crisis big" href="tel:988">
            {t("crisis.call988")}
          </a>
          <a className="btn btn-crisis big" href="sms:988">
            {t("crisis.text988")}
          </a>
          <a className="btn btn-secondary big" href="https://988lifeline.org/chat/" target="_blank" rel="noreferrer noopener">
            {t("crisis.chat988")}
          </a>
        </div>
        <ul className="plain-list">
          <li>
            <strong>{t("crisis.988.tagalog")}</strong>
          </li>
          <li>{t("crisis.988.interpreters")}</li>
          <li>{t("crisis.988.deaf")}</li>
        </ul>
      </section>

      <section className="crisis-card" aria-labelledby="cph">
        <h2 id="cph">{t("crisis.ph.title")}</h2>
        <p>{t("crisis.ph.body")}</p>
        <div className="crisis-buttons">
          <a className="btn btn-secondary" href="tel:+639178998727">
            +63 917 899 8727
          </a>
          <a className="btn btn-secondary" href="tel:+63279898727">
            +63 2 7989 8727
          </a>
          <a className="btn btn-secondary" href="tel:1553">
            1553
          </a>
        </div>
        <p className="help">{t("crisis.ph.landline")}</p>
      </section>
      <p className="help">{t("crisis.sources")}</p>
    </div>
  );
}

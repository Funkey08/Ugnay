import { useId, useState } from "react";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase";
import { useI18n } from "../i18n";

type Answer = boolean | null;

function YesNo({ legend, value, onChange }: { legend: string; value: Answer; onChange: (v: Answer) => void }) {
  const { t } = useI18n();
  const name = useId();
  return (
    <fieldset className="yesno">
      <legend>{legend}</legend>
      <label className="check">
        <input type="radio" name={name} checked={value === true} onChange={() => onChange(true)} />
        <span>{t("common.yes")}</span>
      </label>
      <label className="check">
        <input type="radio" name={name} checked={value === false} onChange={() => onChange(false)} />
        <span>{t("common.no")}</span>
      </label>
    </fieldset>
  );
}

/** Anonymous quick feedback: the entity ID, two yes or no answers and a server timestamp. Nothing else. */
export function Feedback({ entityId }: { entityId: string }) {
  const { t } = useI18n();
  const [worked, setWorked] = useState<Answer>(null);
  const [spoke, setSpoke] = useState<Answer>(null);
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const send = async () => {
    setState("sending");
    try {
      await addDoc(collection(db, "feedback"), { entityId, listingWorked: worked, spokeMyLanguage: spoke, createdAt: serverTimestamp() });
      setState("sent");
    } catch {
      setState("error");
    }
  };
  return (
    <section className="feedback" aria-labelledby="feedback-title">
      <h2 id="feedback-title">{t("feedback.title")}</h2>
      {state === "sent" ? (
        <p role="status">{t("feedback.thanks")}</p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (worked !== null || spoke !== null) void send();
          }}
        >
          <YesNo legend={t("feedback.worked")} value={worked} onChange={setWorked} />
          <YesNo legend={t("feedback.language")} value={spoke} onChange={setSpoke} />
          <p className="help">{t("feedback.privacy")}</p>
          <button type="submit" className="btn btn-secondary" disabled={state === "sending" || (worked === null && spoke === null)}>
            {t("common.continue")}
          </button>
          {state === "error" && <p role="alert">{t("feedback.error")}</p>}
        </form>
      )}
    </section>
  );
}

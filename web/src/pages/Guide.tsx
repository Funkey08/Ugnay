import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useI18n, type Key } from "../i18n";
import { WithData } from "../components/common";
import type { DirectoryData } from "../data/DataContext";
import { evaluate, RULES, toFilters, type Answers, type Question } from "../lib/guide";
import { filtersToParams, runSearch } from "../lib/search";
import { visitorZone } from "../lib/time";
import { US_STATES } from "../lib/usStates";
import { FILTER_LANGUAGES, label, professionAbout } from "../vocab";

const QUESTIONS: Question[] = RULES.questions;

function CrisisBox() {
  const { t } = useI18n();
  return (
    <div className="crisis-box" role="alert">
      <p>
        <strong>{t("guide.safety.box")}</strong>
      </p>
      <p>{t("crisis.strip")}</p>
      <div className="crisis-buttons">
        <a className="btn btn-crisis" href="tel:988">
          {t("crisis.call988")}
        </a>
        <a className="btn btn-crisis" href="sms:988">
          {t("crisis.text988")}
        </a>
        <a className="btn btn-crisis-outline" href="tel:911">
          {t("crisis.call911")}
        </a>
        <Link to="/crisis">{t("crisis.more")}</Link>
      </div>
    </div>
  );
}

function optionKey(q: Question, opt: string): Key {
  if (q.id === "concerns") return "" as Key; // labels come from the vocabulary
  return `guide.${q.id}.${opt}` as Key;
}

function GuideInner({ data }: { data: DirectoryData }) {
  const { t, lang } = useI18n();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Answers>({});
  const [showCrisisBox, setShowCrisisBox] = useState(false);
  const [error, setError] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const groupName = useId();
  const total = QUESTIONS.length;
  const done = step >= total;
  const q = QUESTIONS[step];

  useEffect(() => {
    headingRef.current?.focus();
  }, [step]);

  const setAnswer = (id: keyof Answers, value: unknown) => {
    setError(false);
    setAnswers((a) => ({ ...a, [id]: value }));
  };

  const next = () => {
    if (!q) return;
    const v = answers[q.id];
    const missing = q.required && (v == null || (Array.isArray(v) && v.length === 0));
    if (missing || (q.id === "where" && !answers.state)) {
      setError(true);
      return;
    }
    if (q.id === "safety") {
      if (answers.safety === "yes") {
        navigate("/crisis");
        return;
      }
      if (answers.safety === "not_sure" && !showCrisisBox) {
        setShowCrisisBox(true);
        return;
      }
    }
    setError(false);
    setStep(step + 1);
  };

  const back = () => {
    setError(false);
    if (step > 0) setStep(step - 1);
  };

  const outcome = useMemo(() => (done ? evaluate(answers) : null), [done, answers]);
  const filters = useMemo(() => (outcome ? toFilters(answers, outcome) : null), [outcome, answers]);
  const count = useMemo(
    () => (filters ? runSearch(data.prepared, filters, { index: data.index, visitorZone: visitorZone() }).results.length : 0),
    [filters, data],
  );

  if (done && outcome && filters) {
    const supportGroups = outcome.includeTypes.includes("support_group");
    return (
      <div className="page guide">
        <h1 ref={headingRef} tabIndex={-1}>
          {t("guide.result.title")}
        </h1>
        <div className="guide-result">
          {outcome.professions.length > 0 && (
            <ul className="plain-list">
              {outcome.professions.map((p) => (
                <li key={p}>
                  <strong>{label("professions", p, lang)}</strong>
                  {professionAbout(p, lang) && <>: {professionAbout(p, lang)}</>}
                </li>
              ))}
            </ul>
          )}
          {outcome.reasons.map((r) => (
            <p key={r}>{t(`guide.reason.${r}` as Key)}</p>
          ))}
          {supportGroups && <p>{t("guide.supportGroupAbout")}</p>}
          {outcome.showResources.includes("ph-ncmh") && (
            <p className="note">
              {t("crisis.ph.body")} <a href="tel:+639178998727">+63 917 899 8727</a>, <a href="tel:1553">1553</a>
            </p>
          )}
          <p className="result-count" role="status">
            {count === 1 ? t("guide.result.countOne") : count > 0 ? t("guide.result.count", { count }) : t("guide.result.none")}
          </p>
          <div className="guide-actions">
            <Link className="btn btn-primary big" to={`/browse?${filtersToParams(filters).toString()}`}>
              {t("guide.result.see")}
            </Link>
            <button type="button" className="btn btn-secondary" onClick={() => setStep(total - 1)}>
              {t("common.back")}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setAnswers({});
                setShowCrisisBox(false);
                setStep(0);
              }}
            >
              {t("guide.result.restart")}
            </button>
          </div>
          <p className="crisis-reminder">{t("guide.result.crisis")}</p>
          <p>
            <Link to="/talk-to-a-person">{t("guide.talkToPerson")}</Link>
          </p>
        </div>
      </div>
    );
  }

  const options: string[] =
    q.options === "languages" ? FILTER_LANGUAGES.map((l) => l.code) : (q.options as string[]);
  const extra = q.extra ?? [];
  const value = answers[q.id];
  const multi = q.type === "multi";
  const optLabel = (opt: string): string => {
    if (q.id === "language") {
      if (opt === "english_ok") return t("guide.language.english_ok");
      const l = FILTER_LANGUAGES.find((x) => x.code === opt);
      return l ? (lang === "tl" ? l.tl : l.en) : opt;
    }
    if (q.id === "concerns") return label("concerns", opt, lang);
    return t(optionKey(q, opt));
  };
  const isOn = (opt: string) => (multi ? ((value as string[] | undefined) ?? []).includes(opt) : value === opt);
  const toggleMulti = (opt: string) => {
    const cur = (value as string[] | undefined) ?? [];
    setAnswer(q.id, cur.includes(opt) ? cur.filter((x) => x !== opt) : [...cur, opt]);
  };
  const help: Key | null = q.id === "language" ? "guide.language.help" : q.id === "concerns" ? "guide.concerns.help" : q.id === "when" ? "guide.when.help" : null;

  return (
    <div className="page guide">
      <p className="progress" aria-live="polite">
        {t("guide.progress", { n: step + 1, total })}
      </p>
      <progress max={total} value={step + 1} aria-hidden="true" />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          next();
        }}
      >
        <fieldset className="guide-q" aria-describedby={help ? `${groupName}-help` : undefined}>
          <legend>
            <h1 ref={headingRef} tabIndex={-1}>
              {t(`guide.${q.id}.q` as Key)}
            </h1>
          </legend>
          {help && (
            <p className="help" id={`${groupName}-help`}>
              {t(help)}
            </p>
          )}
          <div className={multi ? "chip-toggle-list" : "option-list"}>
            {[...options, ...extra].map((opt) =>
              multi ? (
                <button key={opt} type="button" className="chip-toggle big" aria-pressed={isOn(opt)} onClick={() => toggleMulti(opt)}>
                  {optLabel(opt)}
                </button>
              ) : (
                <label key={opt} className={`option ${isOn(opt) ? "on" : ""}`}>
                  <input type="radio" name={groupName} checked={isOn(opt)} onChange={() => setAnswer(q.id, opt)} />
                  <span>{optLabel(opt)}</span>
                </label>
              ),
            )}
          </div>
          {q.id === "where" && (
            <div className="where-state">
              <label htmlFor={`${groupName}-state`} className="select-label">
                {t("guide.where.state")}
              </label>
              <select id={`${groupName}-state`} value={answers.state ?? ""} onChange={(e) => setAnswer("state", e.target.value || undefined)}>
                <option value="">{t("guide.where.choose")}</option>
                {US_STATES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
                <option value="outside">{t("guide.where.outside")}</option>
              </select>
            </div>
          )}
        </fieldset>
        {q.id === "safety" && showCrisisBox && <CrisisBox />}
        {error && (
          <p className="form-error" role="alert">
            {t("guide.required")}
          </p>
        )}
        <div className="guide-actions">
          {step > 0 && (
            <button type="button" className="btn btn-secondary" onClick={back}>
              {t("common.back")}
            </button>
          )}
          <button type="submit" className="btn btn-primary">
            {q.id === "safety" && showCrisisBox ? t("common.continue") : !q.required && !value ? t("common.skip") : t("common.next")}
          </button>
        </div>
      </form>
      <p className="guide-exit">
        <Link to="/browse">{t("guide.exit")}</Link>
        <Link to="/talk-to-a-person">{t("guide.talkToPerson")}</Link>
      </p>
      <p className="help">{t("guide.nothingSaved")}</p>
    </div>
  );
}

export function Guide() {
  return <WithData>{(data) => <GuideInner data={data} />}</WithData>;
}

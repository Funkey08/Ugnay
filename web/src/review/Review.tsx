import { useEffect, useState } from "react";
import { Link, NavLink, Route, Routes } from "react-router-dom";
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from "firebase/auth";
import { auth } from "../firebase";
import { useI18n } from "../i18n";
import { DuplicatesQueue, FeedbackList, FlagsQueue, LanguageWorklist, MergeLog } from "./Queues";
import { EntityEditor } from "./EntityEditor";

type AuthState = { status: "loading" } | { status: "out" } | { status: "in"; user: User; reviewer: boolean };

function useReviewer(): AuthState {
  const [state, setState] = useState<AuthState>({ status: "loading" });
  useEffect(
    () =>
      onAuthStateChanged(auth, async (user) => {
        if (!user) {
          setState({ status: "out" });
          return;
        }
        const token = await user.getIdTokenResult(true);
        setState({ status: "in", user, reviewer: token.claims.reviewer === true });
      }),
    [],
  );
  return state;
}

function SignIn() {
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <form
      className="review-signin"
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        try {
          await signInWithEmailAndPassword(auth, email, password);
        } catch (err) {
          setError(String((err as Error).message ?? err));
        }
      }}
    >
      <h2>{t("review.signIn")}</h2>
      <p className="help">{t("review.emulatorNote")}</p>
      <label className="select-label" htmlFor="rv-email">
        {t("review.email")}
      </label>
      <input id="rv-email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
      <label className="select-label" htmlFor="rv-password">
        {t("review.password")}
      </label>
      <input
        id="rv-password"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
      />
      <button type="submit" className="btn btn-primary">
        {t("review.signIn")}
      </button>
      {error && (
        <p className="form-error" role="alert">
          {t("review.signInError", { error })}
        </p>
      )}
    </form>
  );
}

export default function Review() {
  const { t } = useI18n();
  const state = useReviewer();
  if (state.status === "loading") return <p role="status">{t("common.loading")}</p>;
  return (
    <div className="page review">
      <div className="review-head">
        <h1>{t("review.title")}</h1>
        {state.status === "in" && (
          <p>
            {state.user.email}{" "}
            <button type="button" className="link-btn" onClick={() => signOut(auth)}>
              {t("review.signOut")}
            </button>
          </p>
        )}
      </div>
      {state.status === "out" && <SignIn />}
      {state.status === "in" && !state.reviewer && <p role="alert">{t("review.notReviewer")}</p>}
      {state.status === "in" && state.reviewer && (
        <>
          <p className="note">{t("review.rebuildNote")}</p>
          <nav className="review-tabs" aria-label={t("review.title")}>
            <NavLink end to="/review">
              {t("review.tabs.flags")}
            </NavLink>
            <NavLink to="/review/duplicates">{t("review.tabs.dupes")}</NavLink>
            <NavLink to="/review/log">{t("review.tabs.log")}</NavLink>
            <NavLink to="/review/languages">{t("review.tabs.languages")}</NavLink>
            <NavLink to="/review/feedback">{t("review.tabs.feedback")}</NavLink>
          </nav>
          <Routes>
            <Route index element={<FlagsQueue uid={state.user.uid} />} />
            <Route path="duplicates" element={<DuplicatesQueue uid={state.user.uid} />} />
            <Route path="log" element={<MergeLog uid={state.user.uid} />} />
            <Route path="languages" element={<LanguageWorklist uid={state.user.uid} />} />
            <Route path="feedback" element={<FeedbackList />} />
            <Route path="entity/:type/:id" element={<EntityEditor uid={state.user.uid} />} />
            <Route path="*" element={<Link to="/review">{t("review.title")}</Link>} />
          </Routes>
        </>
      )}
    </div>
  );
}

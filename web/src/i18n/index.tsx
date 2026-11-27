import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import en from "./en.json";
import tl from "./tl.json";
import type { Lang } from "../vocab";

export type Key = keyof typeof en;
type Vars = Record<string, string | number>;

const TL: Record<string, { text: string; needsReview: boolean }> = tl.strings;
const EN: Record<string, string> = en;

/** True while any Tagalog string still waits for a native speaker's review. */
export const TAGALOG_IS_DRAFT = Object.values(TL).some((s) => s.needsReview);

export function translate(lang: Lang, key: Key, vars?: Vars): string {
  let s = (lang === "tl" ? TL[key]?.text : undefined) ?? EN[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.split(`{${k}}`).join(String(v));
  return s;
}

interface I18n {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: Key, vars?: Vars) => string;
  locale: string; // for dates and times
}

const Ctx = createContext<I18n | null>(null);

function initialLang(): Lang {
  const nav = typeof navigator !== "undefined" ? navigator.language.toLowerCase() : "en";
  return nav.startsWith("tl") || nav.startsWith("fil") ? "tl" : "en";
}

export function I18nProvider({ children }: { children: ReactNode }) {
  // Kept in memory only: no cookies or local storage.
  const [lang, setLang] = useState<Lang>(initialLang);
  useEffect(() => {
    document.documentElement.lang = lang === "tl" ? "tl" : "en";
  }, [lang]);
  const t = useCallback((key: Key, vars?: Vars) => translate(lang, key, vars), [lang]);
  const value = useMemo(() => ({ lang, setLang, t, locale: lang === "tl" ? "fil-PH" : "en-US" }), [lang, t]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): I18n {
  const c = useContext(Ctx);
  if (!c) throw new Error("useI18n outside I18nProvider");
  return c;
}

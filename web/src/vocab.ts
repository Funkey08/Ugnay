// Labels for every code the app shows. Generated from config/ by `ugnay vocab`.
import vocab from "./generated/vocab.json";

export type Lang = "en" | "tl";

interface Labeled {
  en: string;
  tl?: string;
  about_en?: string;
  about_tl?: string;
  clinical?: boolean;
  prescribes?: boolean;
}

export interface LanguageInfo {
  code: string;
  en: string;
  tl: string;
  filter: boolean;
  sign?: boolean;
  satisfies?: string[];
}

type Group =
  | "professions"
  | "specialties"
  | "concerns"
  | "populations"
  | "approaches"
  | "formats"
  | "org_kinds"
  | "services"
  | "payment"
  | "inclusivity"
  | "delivery"
  | "classification";

const groups = vocab as unknown as Record<Group, Record<string, Labeled>>;

export const LANGUAGES: LanguageInfo[] = vocab.languages as LanguageInfo[];
export const FILTER_LANGUAGES = LANGUAGES.filter((l) => l.filter);
export const FLAG_LABELS: Record<string, string> = vocab.flags;
export const INFORMATIONAL_FLAGS: string[] = vocab.informationalFlags;
export const SOURCES: Record<string, { name: string; url: string | null; kind: string }> = vocab.sources;

function humanize(code: string): string {
  const s = code.replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function label(group: Group, code: string | null | undefined, lang: Lang): string {
  if (!code) return "";
  const entry = groups[group]?.[code];
  if (!entry) return humanize(code);
  return (lang === "tl" && entry.tl) || entry.en;
}

export function codes(group: Group): string[] {
  return Object.keys(groups[group] ?? {});
}

export function professionAbout(code: string | null | undefined, lang: Lang): string | null {
  if (!code) return null;
  const entry = groups.professions[code];
  if (!entry) return null;
  return (lang === "tl" ? entry.about_tl : entry.about_en) ?? entry.about_en ?? null;
}

export function isClinicalProfession(code: string | null | undefined): boolean {
  if (!code) return true; // unknown profession: keep it visible rather than hide a real clinician
  const entry = groups.professions[code];
  return entry ? entry.clinical !== false : true;
}

export function languageLabel(code: string, lang: Lang, fallback?: string): string {
  const info = LANGUAGES.find((l) => l.code === code);
  if (!info) return fallback || code;
  return lang === "tl" ? info.tl : info.en;
}

/** Codes a language entry counts for: itself, anything it "satisfies" (fil -> tgl), and code-switching parts. */
export function languageCovers(code: string, codeSwitching?: string[]): string[] {
  const info = LANGUAGES.find((l) => l.code === code);
  const out = new Set<string>([code, ...(info?.satisfies ?? []), ...(codeSwitching ?? [])]);
  return [...out];
}

export function sourceName(id: string): string {
  if (id === "team") return "Ugnay team";
  if (id === "inference") return "Ugnay guess from location";
  if (id === "seed") return "Ugnay team (seed data)";
  return SOURCES[id]?.name ?? id;
}

export function sourceUrl(id: string): string | null {
  return SOURCES[id]?.url ?? null;
}

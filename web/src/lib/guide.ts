// "Help me choose": rules from config/guide_rules.json, evaluated in the browser. Nothing is stored.
import rulesFile from "../../../config/guide_rules.json";
import { defaultFilters, type BrowseFilters, type CostFilter, type Mode } from "./search";

export type Answers = {
  safety?: "yes" | "not_sure" | "no";
  who?: "me" | "child" | "adult" | "family_ph";
  language?: string[]; // language codes, plus "english_ok"
  concerns?: string[];
  help?: "talk" | "medication" | "both" | "not_sure";
  where?: "online" | "in_person" | "either";
  state?: string; // US state name, or "outside"
  budget?: "free_low" | "moderate" | "any";
  when?: "evenings" | "weekends" | "any";
};

type Condition =
  | { q: keyof Answers; in: string[] }
  | { q: keyof Answers; includes: string }
  | { all: Condition[] }
  | { any: Condition[] }
  | { not: Condition };

interface RuleAction {
  recommend?: string[];
  reason?: string;
  populations?: string[];
  specialtiesWhenRecommended?: Record<string, string[]>;
  includeTypes?: string[];
  services?: string[];
  country?: string;
  mode?: Mode;
  showResources?: string[];
}

export interface Rule {
  id: string;
  when: Condition;
  then: RuleAction;
}

export interface Question {
  id: keyof Answers;
  type: "single" | "multi" | "where";
  required: boolean;
  options: string[] | "languages";
  extra?: string[];
}

export interface RulesFile {
  version: number;
  questions: Question[];
  rules: Rule[];
  talkProfessions: string[];
}

export const RULES = rulesFile as unknown as RulesFile;

function answerValues(a: Answers, q: keyof Answers): string[] {
  const v = a[q];
  if (v == null) return [];
  return Array.isArray(v) ? v : [String(v)];
}

export function matches(c: Condition, a: Answers): boolean {
  if ("all" in c) return c.all.every((x) => matches(x, a));
  if ("any" in c) return c.any.some((x) => matches(x, a));
  if ("not" in c) return !matches(c.not, a);
  const vals = answerValues(a, c.q);
  if ("in" in c) return vals.some((v) => c.in.includes(v));
  return vals.includes(c.includes);
}

export interface Outcome {
  firedRules: string[];
  professions: string[]; // in the order recommended
  reasons: string[]; // reason keys, for i18n (guide.reason.<key>)
  includeTypes: string[];
  services: string[];
  populations: string[];
  specialties: string[];
  country: string | null;
  mode: Mode | null;
  showResources: string[];
}

export function evaluate(a: Answers, rules: Rule[] = RULES.rules): Outcome {
  const out: Outcome = {
    firedRules: [],
    professions: [],
    reasons: [],
    includeTypes: [],
    services: [],
    populations: [],
    specialties: [],
    country: null,
    mode: null,
    showResources: [],
  };
  const add = (arr: string[], vals: string[] = []) => {
    for (const v of vals) if (!arr.includes(v)) arr.push(v);
  };
  const pending: Record<string, string[]>[] = [];
  for (const rule of rules) {
    if (!matches(rule.when, a)) continue;
    const t = rule.then;
    out.firedRules.push(rule.id);
    add(out.professions, t.recommend);
    if (t.reason) add(out.reasons, [t.reason]);
    add(out.includeTypes, t.includeTypes);
    add(out.services, t.services);
    add(out.populations, t.populations);
    add(out.showResources, t.showResources);
    if (t.country) out.country = t.country;
    if (t.mode) out.mode = t.mode;
    if (t.specialtiesWhenRecommended) pending.push(t.specialtiesWhenRecommended);
  }
  for (const map of pending) {
    for (const [prof, specs] of Object.entries(map)) if (out.professions.includes(prof)) add(out.specialties, specs);
  }
  return out;
}

/** Turn answers and the rules outcome into Browse filters. */
export function toFilters(a: Answers, o: Outcome): BrowseFilters {
  const f = defaultFilters();
  f.fromGuide = true;
  const langs = (a.language ?? []).filter((x) => x !== "english_ok");
  if (langs.length) {
    if (a.language?.includes("english_ok")) langs.push("eng");
    f.langs = langs;
  }
  // Professions are a filter; extra types (support groups, organizations) widen it.
  f.types = [...o.professions, ...o.includeTypes];
  f.services = o.services;
  // Concerns, populations and specialties rank results first instead of hiding the rest,
  // because most sources do not list them.
  f.prefer = {
    concerns: (a.concerns ?? []).filter((c) => c !== "talk"),
    populations: o.populations,
    specialties: o.specialties,
    professions: o.professions,
  };
  // How and where.
  const mode: Mode = o.mode ?? (a.where === "online" ? "online" : a.where === "in_person" ? "in_person" : "");
  f.mode = mode;
  if (o.country) {
    f.loc = { country: o.country };
  } else if (a.state && a.state !== "outside") {
    f.loc = { country: "US", region: a.state };
    // Online care can come from anywhere; keep listings near the visitor first.
    f.alsoOnline = mode !== "in_person";
    f.sort = "nearest";
  }
  const cost: CostFilter = a.budget === "free_low" ? "low" : "";
  f.cost = cost;
  if (a.when === "evenings") f.evening = true;
  if (a.when === "weekends") f.weekend = true;
  return f;
}

/** The sequence of screens, given the answers so far. */
export function questionIds(): (keyof Answers)[] {
  return RULES.questions.map((q) => q.id);
}

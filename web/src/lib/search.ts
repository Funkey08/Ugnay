// Filtering and ranking for Browse. Everything runs in the browser over the published records.
import MiniSearch from "minisearch";
import type { DirectoryItem, Evidence, Location, Organization, Provider, Resource } from "../types";
import { EVIDENCE_RANK } from "../types";
import { isClinicalProfession, label, languageCovers, LANGUAGES } from "../vocab";
import { availableInEvening, availableOnWeekend } from "./time";
import { isFree, isLowCost, minUsd } from "./money";
import { locationScore, matchesLocation, selectionDepth, type LocationSelection } from "./locations";

// ----------------------------------------------------------------------------- filters
export type Mode = "" | "online" | "in_person";
export type CostFilter = "" | "free" | "low";
export type SortKey = "best" | "nearest" | "cost";

export interface BrowseFilters {
  q: string;
  langs: string[];
  includeLikely: boolean;
  types: string[]; // profession codes, "org", "support_group"
  licensedOnly: boolean;
  concerns: string[];
  populations: string[];
  formats: string[];
  mode: Mode;
  loc: LocationSelection;
  alsoOnline: boolean; // with a location: also show listings elsewhere that offer online sessions
  onlineOnly: boolean;
  cost: CostFilter;
  evening: boolean;
  weekend: boolean;
  access: string[]; // sign, text, deaf, visual
  services: string[]; // organizations must offer one of these
  sort: SortKey;
  prefer: { concerns: string[]; populations: string[]; specialties: string[]; professions: string[] };
  fromGuide: boolean;
}

export function defaultFilters(): BrowseFilters {
  return {
    q: "",
    langs: [],
    includeLikely: true,
    types: [],
    licensedOnly: true,
    concerns: [],
    populations: [],
    formats: [],
    mode: "",
    loc: {},
    alsoOnline: false,
    onlineOnly: false,
    cost: "",
    evening: false,
    weekend: false,
    access: [],
    services: [],
    sort: "best",
    prefer: { concerns: [], populations: [], specialties: [], professions: [] },
    fromGuide: false,
  };
}

const list = (v: string | null) => (v ? v.split(",").filter(Boolean) : []);

export function filtersFromParams(p: URLSearchParams): BrowseFilters {
  const f = defaultFilters();
  f.q = p.get("q") ?? "";
  f.langs = list(p.get("lang"));
  f.includeLikely = p.get("likely") !== "0";
  f.types = list(p.get("types"));
  f.licensedOnly = p.get("lic") !== "0";
  f.concerns = list(p.get("concerns"));
  f.populations = list(p.get("pops"));
  f.formats = list(p.get("formats"));
  f.mode = (p.get("mode") as Mode) || "";
  f.loc = {
    country: p.get("country") || undefined,
    region: p.get("region") || undefined,
    province: p.get("province") || undefined,
    city: p.get("city") || undefined,
  };
  f.alsoOnline = p.get("alsoOnline") === "1";
  f.onlineOnly = p.get("onlineOnly") === "1";
  f.cost = (p.get("cost") as CostFilter) || "";
  f.evening = p.get("eve") === "1";
  f.weekend = p.get("wkd") === "1";
  f.access = list(p.get("access"));
  f.services = list(p.get("services"));
  f.sort = (p.get("sort") as SortKey) || "best";
  f.prefer = { concerns: list(p.get("pc")), populations: list(p.get("pp")), specialties: list(p.get("ps")), professions: list(p.get("pr")) };
  f.fromGuide = p.get("from") === "guide";
  return f;
}

export function filtersToParams(f: BrowseFilters): URLSearchParams {
  const p = new URLSearchParams();
  const set = (k: string, v: string | string[] | undefined | null, skip?: string) => {
    const s = Array.isArray(v) ? v.join(",") : v ?? "";
    if (s && s !== skip) p.set(k, s);
  };
  set("q", f.q);
  set("lang", f.langs);
  if (!f.includeLikely) p.set("likely", "0");
  set("types", f.types);
  if (!f.licensedOnly) p.set("lic", "0");
  set("concerns", f.concerns);
  set("pops", f.populations);
  set("formats", f.formats);
  set("mode", f.mode);
  set("country", f.loc.country);
  set("region", f.loc.region);
  set("province", f.loc.province);
  set("city", f.loc.city);
  if (f.alsoOnline) p.set("alsoOnline", "1");
  if (f.onlineOnly) p.set("onlineOnly", "1");
  set("cost", f.cost);
  if (f.evening) p.set("eve", "1");
  if (f.weekend) p.set("wkd", "1");
  set("access", f.access);
  set("services", f.services);
  set("sort", f.sort, "best");
  set("pc", f.prefer.concerns);
  set("pp", f.prefer.populations);
  set("ps", f.prefer.specialties);
  set("pr", f.prefer.professions);
  if (f.fromGuide) p.set("from", "guide");
  return p;
}

// ----------------------------------------------------------------------------- prepared listings
export interface Prepared {
  key: string;
  entry: DirectoryItem;
  typeCode: string; // profession code, "org" or "support_group"
  clinical: boolean;
  langRank: Map<string, number>; // language code -> best evidence rank (0 verified ... 3 inferred)
  online: boolean;
  inPerson: boolean;
  formats: string[];
  concerns: string[];
  populations: string[];
  specialties: string[];
  services: string[];
  access: Set<string>;
  free: boolean;
  low: boolean;
  minUsd: number | null;
  locations: Location[];
  completeness: number;
  placeholder: boolean;
  sortName: string;
}

const ONLINE_FORMATS = new Set(["video", "phone", "text_chat"]);
const BROWSE_RESOURCE_KINDS = new Set(["support_group", "community_org"]);

export function directoryItems(providers: Provider[], orgs: Organization[], resources: Resource[]): DirectoryItem[] {
  return [
    ...providers.map((item) => ({ type: "provider" as const, item })),
    ...orgs.map((item) => ({ type: "organization" as const, item })),
    ...resources.filter((r) => BROWSE_RESOURCE_KINDS.has(r.kind)).map((item) => ({ type: "resource" as const, item })),
  ];
}

export function prepare(entry: DirectoryItem): Prepared {
  const it = entry.item;
  const langRank = new Map<string, number>();
  for (const l of it.languages ?? []) {
    for (const code of languageCovers(l.code, l.codeSwitching)) {
      const r = EVIDENCE_RANK[l.evidence as Evidence] ?? 4;
      if (r < (langRank.get(code) ?? 99)) langRank.set(code, r);
    }
  }
  const access = new Set<string>();
  let formats: string[] = [];
  let online = false;
  let inPerson = false;
  let typeCode = "org";
  let clinical = true;
  let concerns: string[] = [];
  let populations: string[] = [];
  let specialties: string[] = [];
  let services: string[] = [];
  let free = false;
  let low = false;
  let usd: number | null = null;
  const hasPlace = (it.locations ?? []).some((l) => l.street || l.locality);
  if (entry.type === "provider" || entry.type === "organization") {
    const x = entry.item;
    formats = x.formats ?? [];
    const delivery = entry.type === "organization" ? entry.item.delivery : null;
    online = x.onlineOnly || formats.some((f) => ONLINE_FORMATS.has(f)) || delivery === "online" || delivery === "hybrid" ||
      (entry.type === "organization" && entry.item.kind === "online_service");
    inPerson = !x.onlineOnly && (formats.includes("in_person") || delivery === "face_to_face" || delivery === "hybrid" || (hasPlace && !formats.length));
    concerns = x.concerns ?? [];
    populations = x.populations ?? [];
    specialties = x.specialties ?? [];
    const payment = entry.type === "organization" ? entry.item.payment ?? [] : [];
    free = isFree(x.cost, payment);
    low = isLowCost(x.cost, payment);
    usd = minUsd(x.cost, payment);
    const a = x.accessibility;
    if (a?.signLanguages?.length || langRank.has("psp") || langRank.has("ase")) access.add("sign");
    if (a?.textBasedSessions || formats.includes("text_chat")) access.add("text");
    if (a?.deafInclusive) access.add("deaf");
    if (a?.visualImpairmentSupport) access.add("visual");
    if (entry.type === "provider") {
      typeCode = entry.item.profession ?? "unknown";
      clinical = isClinicalProfession(entry.item.profession);
    } else {
      const o = entry.item;
      typeCode = o.kind === "support_group" ? "support_group" : "org";
      clinical = o.kind !== "advocacy_group";
      services = o.services ?? [];
      if (o.inclusivityTags?.includes("deaf_inclusive")) access.add("deaf");
      if (o.inclusivityTags?.includes("persons_with_visual_impairment")) access.add("visual");
    }
  } else {
    const r = entry.item;
    typeCode = "support_group";
    online = r.channels.some((c) => c.type !== "call") || !(r.locations ?? []).length;
    inPerson = hasPlace;
    free = true; // community support groups listed here are free unless they say otherwise
    low = true;
    usd = 0;
    if (r.channels.some((c) => c.type === "text" || c.type === "chat")) access.add("text");
  }
  return {
    key: `${entry.type}:${it.id}`,
    entry,
    typeCode,
    clinical,
    langRank,
    online,
    inPerson,
    formats,
    concerns,
    populations,
    specialties,
    services,
    access,
    free,
    low,
    minUsd: usd,
    locations: it.locations ?? [],
    completeness: it.record?.completeness ?? 0,
    placeholder: !!it.record?.isPlaceholder,
    sortName: it.sortName || it.displayName.toLowerCase(),
  };
}

// ----------------------------------------------------------------------------- text index
function searchText(p: Prepared): Record<string, string> {
  const it = p.entry.item;
  const both = (group: Parameters<typeof label>[0], codes: string[]) =>
    codes.map((c) => `${label(group, c, "en")} ${label(group, c, "tl")}`).join(" ");
  const kind =
    p.entry.type === "provider"
      ? both("professions", [p.entry.item.profession ?? ""].filter(Boolean)) + " " + (p.entry.item.credentials ?? []).join(" ")
      : p.entry.type === "organization"
        ? both("org_kinds", [p.entry.item.kind ?? ""].filter(Boolean)) + " " + both("services", p.services)
        : "support group";
  const places = p.locations
    .flatMap((l) => [l.label, l.locality?.name, l.sublocality?.name, l.admin2?.name, l.admin1?.name, l.country.name, l.street])
    .filter(Boolean)
    .join(" ");
  const langs = [...p.langRank.keys()]
    .map((code) => {
      const info = LANGUAGES.find((l) => l.code === code);
      return info ? `${info.en} ${info.tl}` : code;
    })
    .join(" ");
  const raw = (it.languages ?? []).map((l) => l.rawLabel ?? "").join(" ");
  const topics = [both("concerns", p.concerns), both("populations", p.populations), both("specialties", p.specialties)].join(" ");
  const extra =
    p.entry.type === "provider"
      ? (p.entry.item.affiliations ?? []).map((a) => a.name ?? "").join(" ") + " " + (p.entry.item.description ?? "")
      : p.entry.type === "organization"
        ? p.entry.item.description ?? ""
        : p.entry.item.description ?? "";
  return { id: p.key, name: it.displayName, kind, places, langs: `${langs} ${raw}`, topics, extra };
}

export function buildIndex(items: Prepared[]): MiniSearch {
  const ms = new MiniSearch({
    fields: ["name", "kind", "places", "langs", "topics", "extra"],
    storeFields: [],
    searchOptions: { boost: { name: 3, langs: 2, places: 2, kind: 1.5 }, prefix: true, fuzzy: 0.15, combineWith: "AND" },
  });
  ms.addAll(items.map(searchText));
  return ms;
}

// ----------------------------------------------------------------------------- run
export interface SearchResult {
  results: Prepared[];
  strongCount: number; // results whose matching language is verified, self-reported or stated
  likelyCount: number; // results that match only through a likely (inferred) language
  langMatch: Map<string, number>; // key -> best evidence rank among the selected languages
}

function langBest(p: Prepared, langs: string[]): number | null {
  let best: number | null = null;
  for (const code of langs) {
    const r = p.langRank.get(code);
    if (r != null && (best == null || r < best)) best = r;
  }
  return best;
}

export interface SearchContext {
  index: MiniSearch | null;
  visitorZone: string;
}

export function runSearch(items: Prepared[], f: BrowseFilters, ctx: SearchContext): SearchResult {
  let textScores: Map<string, number> | null = null;
  const q = f.q.trim();
  if (q && ctx.index) {
    textScores = new Map();
    const hits = ctx.index.search(q);
    const top = hits.length ? hits[0].score : 1;
    for (const h of hits) textScores.set(String(h.id), h.score / top);
  }
  const depth = selectionDepth(f.loc);
  const langMatch = new Map<string, number>();
  const out: Prepared[] = [];
  let strong = 0;
  let likely = 0;
  const maxRank = f.includeLikely ? 3 : 2;

  for (const p of items) {
    if (textScores && !textScores.has(p.key)) continue;
    if (f.licensedOnly && !p.clinical && !f.types.includes(p.typeCode)) continue;
    if (f.types.length && !f.types.includes(p.typeCode)) continue;
    if (f.langs.length) {
      const r = langBest(p, f.langs);
      if (r == null || r > maxRank) continue;
      langMatch.set(p.key, r);
    }
    if (f.concerns.length && !f.concerns.some((c) => p.concerns.includes(c))) continue;
    if (f.populations.length && !f.populations.some((c) => p.populations.includes(c))) continue;
    if (f.formats.length && !f.formats.some((c) => p.formats.includes(c))) continue;
    if (f.mode === "online" && !p.online) continue;
    if (f.mode === "in_person" && !p.inPerson) continue;
    if (f.onlineOnly && !(p.online && !p.inPerson)) continue;
    if (depth > 0 && !matchesLocation(p.locations, f.loc) && !(f.alsoOnline && p.online)) continue;
    if (f.cost === "free" && !p.free) continue;
    if (f.cost === "low" && !p.low) continue;
    if (f.services.length && p.entry.type === "organization" && !f.services.some((s) => p.services.includes(s))) continue;
    if (f.access.length && !f.access.every((a) => p.access.has(a))) continue;
    if (f.evening || f.weekend) {
      if (p.entry.type === "resource") continue;
      const av = p.entry.item.availability;
      if (f.evening && !availableInEvening(av, ctx.visitorZone)) continue;
      if (f.weekend && !availableOnWeekend(av, ctx.visitorZone)) continue;
    }
    out.push(p);
    if (f.langs.length) {
      if ((langMatch.get(p.key) ?? 9) <= 2) strong += 1;
      else likely += 1;
    }
  }

  const score = (p: Prepared): number => {
    let s = p.completeness;
    if (textScores) s += 3 * (textScores.get(p.key) ?? 0);
    if (f.langs.length) {
      const r = langMatch.get(p.key);
      s += r == null ? 0 : r <= 0 ? 1.5 : r <= 2 ? 1.0 : 0.3;
    }
    const pref = f.prefer;
    s += 0.5 * pref.concerns.filter((c) => p.concerns.includes(c)).length;
    s += 0.5 * pref.populations.filter((c) => p.populations.includes(c)).length;
    s += 0.7 * pref.specialties.filter((c) => p.specialties.includes(c)).length;
    if (pref.professions.length) {
      // A small nudge for the order the guide recommends; it should not outweigh language or concerns.
      const i = pref.professions.indexOf(p.typeCode);
      if (i >= 0) s += 0.1 * (pref.professions.length - i);
    }
    if (depth > 0) s += 0.3 * locationScore(p.locations, f.loc);
    return s;
  };

  if (f.sort === "nearest" && depth > 0) {
    out.sort((a, b) => locationScore(b.locations, f.loc) - locationScore(a.locations, f.loc) || score(b) - score(a) || a.sortName.localeCompare(b.sortName));
  } else if (f.sort === "cost") {
    out.sort((a, b) => (a.minUsd ?? Infinity) - (b.minUsd ?? Infinity) || score(b) - score(a) || a.sortName.localeCompare(b.sortName));
  } else {
    const cache = new Map(out.map((p) => [p.key, score(p)]));
    out.sort((a, b) => (cache.get(b.key) ?? 0) - (cache.get(a.key) ?? 0) || a.sortName.localeCompare(b.sortName));
  }
  return { results: out, strongCount: strong, likelyCount: likely, langMatch };
}

/** Count of active filters (for the "Filters (3)" button). */
export function activeFilterCount(f: BrowseFilters): number {
  let n = 0;
  n += f.langs.length ? 1 : 0;
  n += f.types.length ? 1 : 0;
  n += f.concerns.length ? 1 : 0;
  n += f.populations.length ? 1 : 0;
  n += f.formats.length ? 1 : 0;
  n += f.mode ? 1 : 0;
  n += selectionDepth(f.loc) ? 1 : 0;
  n += f.onlineOnly ? 1 : 0;
  n += f.cost ? 1 : 0;
  n += f.evening ? 1 : 0;
  n += f.weekend ? 1 : 0;
  n += f.access.length ? 1 : 0;
  n += f.services.length ? 1 : 0;
  n += f.licensedOnly ? 0 : 1;
  return n;
}

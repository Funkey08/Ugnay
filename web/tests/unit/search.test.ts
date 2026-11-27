import { describe, expect, it } from "vitest";
import { buildIndex, defaultFilters, directoryItems, filtersFromParams, filtersToParams, prepare, runSearch, type BrowseFilters } from "../../src/lib/search";
import { lang, loc, organization, provider } from "../builders";

const zone = "America/Los_Angeles";

function setup() {
  const verifiedTgl = provider({ displayName: "Verified Tagalog", languages: [lang("tgl", "verified")], locations: [loc("PH", "Metro Manila (NCR)", "Metro Manila", "Quezon City", "1 Example St")] });
  const likelyTgl = provider({ displayName: "Likely Tagalog", languages: [lang("tgl", "inferred"), lang("eng", "inferred")], locations: [loc("PH", "Central Luzon", "Pampanga", "Angeles City")] });
  const filipino = provider({ displayName: "Filipino Speaker", languages: [lang("fil", "stated_by_source")], formats: ["video"] });
  const taglish = provider({ displayName: "Taglish Speaker", languages: [lang("tgl", "stated_by_source", ["tgl", "eng"])] });
  const sample = provider({
    displayName: "Sample Therapist Z",
    profession: "licensed_therapist",
    languages: [lang("ilo", "stated_by_source")],
    formats: ["video", "phone"],
    locations: [loc("US", "California", "San Mateo County", "Daly City")],
    cost: { amountMin: 60, amountMax: 100, currency: "USD", unit: "session", free: null, slidingScale: true, paymentMethods: [], insuranceAccepted: [], notes: null },
    availability: { timezone: "America/Los_Angeles", weekly: [{ day: 0, start: "13:00", end: "17:00" }, { day: 3, start: "18:00", end: "21:00" }], byAppointmentOnly: null, asOf: "2026-11-27", notes: null },
    record: { ...provider().record, isPlaceholder: true },
  });
  const coach = provider({ displayName: "Life Coach", profession: "non_clinical", languages: [lang("tgl", "stated_by_source")] });
  const freeClinic = organization({ displayName: "Free Clinic", payment: ["free"], services: ["drug_rehabilitation"], delivery: "face_to_face", locations: [loc("PH", "Central Visayas", "Cebu", "Cebu City", "Osmena Blvd")] });
  const items = directoryItems([verifiedTgl, likelyTgl, filipino, taglish, sample, coach], [freeClinic], []).map(prepare);
  return { items, index: buildIndex(items) };
}

function names(f: Partial<BrowseFilters>): string[] {
  const { items, index } = setup();
  return runSearch(items, { ...defaultFilters(), ...f }, { index, visitorZone: zone }).results.map((p) => p.entry.item.displayName);
}

describe("language filter", () => {
  it("counts verified or stated separately from likely", () => {
    const { items, index } = setup();
    const r = runSearch(items, { ...defaultFilters(), langs: ["tgl"] }, { index, visitorZone: zone });
    // Verified Tagalog, Filipino (satisfies Tagalog), Taglish: strong. Likely Tagalog: likely.
    expect(r.strongCount).toBe(3);
    expect(r.likelyCount).toBe(1);
    expect(r.results[0].entry.item.displayName).toBe("Verified Tagalog");
  });

  it("drops likely matches when 'Include likely matches' is off", () => {
    expect(names({ langs: ["tgl"], includeLikely: false })).not.toContain("Likely Tagalog");
    expect(names({ langs: ["tgl"], includeLikely: true })).toContain("Likely Tagalog");
  });

  it("treats Taglish as Tagalog and English", () => {
    expect(names({ langs: ["eng"], includeLikely: false })).toEqual(["Taglish Speaker"]);
  });

  it("matches any of several chosen languages", () => {
    expect(names({ langs: ["ilo", "fil"] }).sort()).toEqual(["Filipino Speaker", "Sample Therapist Z"]);
  });
});

describe("other filters", () => {
  it("hides non-clinical listings by default", () => {
    expect(names({})).not.toContain("Life Coach");
    expect(names({ licensedOnly: false })).toContain("Life Coach");
  });

  it("filters by type of help", () => {
    expect(names({ types: ["licensed_therapist"] })).toEqual(["Sample Therapist Z"]);
    expect(names({ types: ["org"] })).toEqual(["Free Clinic"]);
  });

  it("filters cost: free, and free or low cost (sliding scale counts)", () => {
    expect(names({ cost: "free" })).toEqual(["Free Clinic"]);
    expect(names({ cost: "low" }).sort()).toEqual(["Free Clinic", "Sample Therapist Z"]);
  });

  it("filters by location, optionally keeping online listings elsewhere", () => {
    expect(names({ loc: { country: "US", region: "California" } })).toEqual(["Sample Therapist Z"]);
    expect(names({ loc: { country: "US", region: "California" }, alsoOnline: true }).sort()).toEqual(["Filipino Speaker", "Sample Therapist Z"]);
    expect(names({ loc: { country: "PH", region: "Central Luzon", province: "Pampanga", city: "Angeles City" } })).toEqual(["Likely Tagalog"]);
  });

  it("sorts nearest by how closely the location matches", () => {
    const r = names({ loc: { country: "US", region: "California" }, alsoOnline: true, sort: "nearest" });
    expect(r[0]).toBe("Sample Therapist Z");
  });

  it("filters online and in person", () => {
    expect(names({ mode: "online" }).sort()).toEqual(["Filipino Speaker", "Sample Therapist Z"]);
    expect(names({ mode: "in_person" })).toContain("Free Clinic");
    expect(names({ mode: "in_person" })).toContain("Verified Tagalog"); // has a street address and no formats listed
  });

  it("filters evening availability in the visitor's time zone", () => {
    const { items, index } = setup();
    const la = runSearch(items, { ...defaultFilters(), evening: true }, { index, visitorZone: "America/Los_Angeles" });
    expect(la.results.map((p) => p.entry.item.displayName)).toEqual(["Sample Therapist Z"]);
    // 6 pm to 9 pm in Los Angeles is morning in Manila, and Sunday 1 pm to 5 pm is early morning there.
    const mnl = runSearch(items, { ...defaultFilters(), evening: true }, { index, visitorZone: "Asia/Manila" });
    expect(mnl.results).toEqual([]);
  });

  it("filters weekend availability and services", () => {
    expect(names({ weekend: true })).toEqual(["Sample Therapist Z"]);
    expect(names({ services: ["drug_rehabilitation"], types: ["org"] })).toEqual(["Free Clinic"]);
  });

  it("sorts by lowest cost with unknown fees last", () => {
    const r = names({ sort: "cost" });
    expect(r.slice(0, 2)).toEqual(["Free Clinic", "Sample Therapist Z"]);
  });
});

describe("text search", () => {
  it("finds listings by language name and by place", () => {
    expect(names({ q: "Ilocano" })).toEqual(["Sample Therapist Z"]);
    expect(names({ q: "Daly City" })).toEqual(["Sample Therapist Z"]);
    expect(names({ q: "Tagalog", loc: { country: "PH" } }).sort()).toEqual(["Likely Tagalog", "Verified Tagalog"]);
  });
});

describe("URL parameters", () => {
  it("round-trip every filter", () => {
    const f: BrowseFilters = {
      ...defaultFilters(),
      q: "anxiety",
      langs: ["tgl", "ilo"],
      includeLikely: false,
      types: ["psychologist", "org"],
      licensedOnly: false,
      concerns: ["grief"],
      populations: ["adults"],
      formats: ["video"],
      mode: "online",
      loc: { country: "US", region: "California", province: "San Mateo County", city: "Daly City" },
      alsoOnline: true,
      onlineOnly: true,
      cost: "low",
      evening: true,
      weekend: true,
      access: ["sign"],
      services: ["medication"],
      sort: "nearest",
      prefer: { concerns: ["family"], populations: ["children"], specialties: ["child_adolescent_psychiatry"], professions: ["psychiatrist"] },
      fromGuide: true,
    };
    expect(filtersFromParams(filtersToParams(f))).toEqual(f);
    expect(filtersFromParams(filtersToParams(defaultFilters()))).toEqual(defaultFilters());
  });
});

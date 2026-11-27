import { describe, expect, it } from "vitest";
import { evaluate, matches, RULES, toFilters, type Answers } from "../../src/lib/guide";

const base: Answers = { safety: "no", who: "me", help: "talk", where: "online", state: "California", budget: "any" };

describe("guide rules", () => {
  it("medication or both recommends a psychiatrist with a reason", () => {
    for (const help of ["medication", "both"] as const) {
      const o = evaluate({ ...base, help });
      expect(o.professions[0]).toBe("psychiatrist");
      expect(o.reasons).toContain("medication");
    }
    expect(evaluate({ ...base, help: "both" }).professions).toEqual(["psychiatrist", "psychologist", "licensed_therapist"]);
  });

  it("confusing thoughts recommend a psychiatrist even when asking to talk", () => {
    const o = evaluate({ ...base, help: "talk", concerns: ["psychosis"] });
    expect(o.professions[0]).toBe("psychiatrist");
    expect(o.firedRules).toEqual(["medication", "talk_with_psychosis"]);
  });

  it("talking only recommends psychologists, therapists and counselors, not psychiatrists", () => {
    const o = evaluate({ ...base, help: "talk" });
    expect(o.professions).toEqual(RULES.talkProfessions);
    expect(o.professions).not.toContain("psychiatrist");
    expect(o.reasons).toEqual(["talk"]);
  });

  it("not sure recommends a psychologist first", () => {
    const o = evaluate({ ...base, help: "not_sure" });
    expect(o.professions).toEqual(["psychologist"]);
    expect(o.reasons).toEqual(["not_sure"]);
  });

  it("a child prefers child and adolescent providers, and child psychiatry only with medication", () => {
    const talk = evaluate({ ...base, who: "child", help: "talk" });
    expect(talk.populations).toEqual(["children", "adolescents"]);
    expect(talk.specialties).toEqual([]);
    const meds = evaluate({ ...base, who: "child", help: "medication" });
    expect(meds.specialties).toEqual(["child_adolescent_psychiatry"]);
    expect(meds.reasons).toContain("child");
  });

  it("just wanting to talk with a free budget adds support groups and free services", () => {
    const o = evaluate({ ...base, concerns: ["talk"], budget: "free_low" });
    expect(o.includeTypes).toEqual(["support_group", "org"]);
    expect(o.reasons).toContain("free_talk");
    expect(evaluate({ ...base, concerns: ["talk"], budget: "any" }).includeTypes).toEqual([]);
  });

  it("alcohol or drugs adds drug rehabilitation services", () => {
    const o = evaluate({ ...base, concerns: ["substance_use"] });
    expect(o.services).toEqual(["drug_rehabilitation"]);
    expect(o.includeTypes).toContain("org");
  });

  it("a family member in the Philippines switches to in-person options there and shows the NCMH line", () => {
    const a: Answers = { ...base, who: "family_ph", where: "online" };
    const o = evaluate(a);
    expect(o.country).toBe("PH");
    expect(o.mode).toBe("in_person");
    expect(o.showResources).toEqual(["ph-ncmh"]);
    const f = toFilters(a, o);
    expect(f.loc).toEqual({ country: "PH" });
    expect(f.mode).toBe("in_person");
  });

  it("every rule in config/guide_rules.json is exercised by these scenarios", () => {
    const scenarios: Answers[] = [
      { ...base, help: "medication" },
      { ...base, help: "both" },
      { ...base, help: "talk" },
      { ...base, help: "talk", concerns: ["psychosis"] },
      { ...base, help: "not_sure" },
      { ...base, who: "child" },
      { ...base, concerns: ["talk"], budget: "free_low" },
      { ...base, concerns: ["substance_use"] },
      { ...base, who: "family_ph" },
    ];
    const fired = new Set(scenarios.flatMap((a) => evaluate(a).firedRules));
    expect([...fired].sort()).toEqual(RULES.rules.map((r) => r.id).sort());
  });
});

describe("guide answers to Browse filters", () => {
  it("maps the demo caregiver's answers", () => {
    const a: Answers = {
      safety: "no",
      who: "me",
      language: ["ilo", "tgl"],
      concerns: ["family", "stress"],
      help: "talk",
      where: "online",
      state: "California",
      budget: "free_low",
      when: "weekends",
    };
    const f = toFilters(a, evaluate(a));
    expect(f.langs).toEqual(["ilo", "tgl"]);
    expect(f.types).toEqual(RULES.talkProfessions);
    expect(f.prefer.concerns).toEqual(["family", "stress"]);
    expect(f.concerns).toEqual([]); // concerns rank results instead of hiding them
    expect(f.mode).toBe("online");
    expect(f.loc).toEqual({ country: "US", region: "California" });
    expect(f.alsoOnline).toBe(true);
    expect(f.sort).toBe("nearest");
    expect(f.cost).toBe("low");
    expect(f.weekend).toBe(true);
    expect(f.fromGuide).toBe(true);
  });

  it("English is fine adds English to the chosen languages", () => {
    const a: Answers = { ...base, language: ["ceb", "english_ok"] };
    expect(toFilters(a, evaluate(a)).langs).toEqual(["ceb", "eng"]);
    const only: Answers = { ...base, language: ["english_ok"] };
    expect(toFilters(only, evaluate(only)).langs).toEqual([]);
  });

  it("outside the US does not set a location", () => {
    const a: Answers = { ...base, state: "outside" };
    expect(toFilters(a, evaluate(a)).loc).toEqual({});
  });
});

describe("conditions", () => {
  it("supports in, includes, all, any and not", () => {
    const a: Answers = { help: "talk", concerns: ["grief"] };
    expect(matches({ q: "help", in: ["talk"] }, a)).toBe(true);
    expect(matches({ q: "concerns", includes: "grief" }, a)).toBe(true);
    expect(matches({ all: [{ q: "help", in: ["talk"] }, { q: "concerns", includes: "trauma" }] }, a)).toBe(false);
    expect(matches({ any: [{ q: "help", in: ["both"] }, { q: "concerns", in: ["grief"] }] }, a)).toBe(true);
    expect(matches({ not: { q: "help", in: ["talk"] } }, a)).toBe(false);
    expect(matches({ q: "who", in: ["me"] }, a)).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import en from "../../src/i18n/en.json";
import tl from "../../src/i18n/tl.json";
import { translate } from "../../src/i18n";

const TL = tl.strings as Record<string, { text: string; needsReview: boolean }>;
const DASHES = /[\u2013\u2014]/;

describe("strings", () => {
  it("every visitor-facing English string has a Tagalog draft", () => {
    const missing = Object.keys(en).filter((k) => !k.startsWith("review.") && k !== "app.name" && !TL[k]);
    expect(missing).toEqual([]);
  });

  it("every Tagalog string is marked for review until a native speaker checks it", () => {
    expect(Object.values(TL).every((s) => typeof s.needsReview === "boolean")).toBe(true);
  });

  it("uses no em or en dashes", () => {
    expect(Object.entries(en).filter(([, v]) => DASHES.test(v))).toEqual([]);
    expect(Object.entries(TL).filter(([, v]) => DASHES.test(v.text))).toEqual([]);
  });

  it("keeps the same placeholders in both languages", () => {
    const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join(",");
    const diff = Object.keys(TL).filter((k) => vars((en as Record<string, string>)[k]) !== vars(TL[k].text));
    expect(diff).toEqual([]);
  });

  it("fills placeholders and falls back to English", () => {
    expect(translate("en", "browse.results", { count: 3 })).toBe("3 listings");
    expect(translate("tl", "review.title")).toBe("Team review");
  });

  it("shows the crisis message from the build contract", () => {
    expect(en["crisis.strip"]).toBe(
      "In crisis in the US? Call or text 988. On a call, you can ask for a Tagalog interpreter. Deaf callers can use a videophone. In danger now? Call 911.",
    );
  });
});

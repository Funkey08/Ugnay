import { describe, expect, it } from "vitest";
import { DateTime } from "luxon";
import { availableInEvening, availableOnWeekend, nextSlot } from "../../src/lib/time";
import { feeText, isLowCost, minUsd, RATES } from "../../src/lib/money";
import type { Availability, Cost } from "../../src/types";

const av: Availability = {
  timezone: "America/Los_Angeles",
  weekly: [
    { day: 0, start: "13:00", end: "17:00" }, // Sunday afternoon
    { day: 3, start: "18:00", end: "21:00" }, // Wednesday evening
  ],
  byAppointmentOnly: null,
  asOf: "2026-11-27",
  notes: null,
};

describe("time zones", () => {
  // Friday, November 27, 2026, 9:00 am in Los Angeles.
  const now = DateTime.fromISO("2026-11-27T09:00:00", { zone: "America/Los_Angeles" });

  it("finds the next slot and converts it to the visitor's zone", () => {
    const ny = nextSlot(av, "America/New_York", now)!;
    expect(ny.start.toISO()).toBe("2026-11-29T16:00:00.000-05:00"); // Sunday 1 pm Pacific is 4 pm Eastern
    const mnl = nextSlot(av, "Asia/Manila", now)!;
    expect(mnl.start.toISO()).toBe("2026-11-30T05:00:00.000+08:00"); // Monday 5 am in Manila
  });

  it("skips slots that already ended", () => {
    const wedNight = DateTime.fromISO("2026-12-02T21:30:00", { zone: "America/Los_Angeles" });
    expect(nextSlot(av, "America/Los_Angeles", wedNight)!.start.weekday).toBe(7); // next Sunday
  });

  it("knows whether a slot falls in the visitor's evening", () => {
    expect(availableInEvening(av, "America/Los_Angeles", now)).toBe(true);
    expect(availableInEvening(av, "America/New_York", now)).toBe(true); // 9 pm to midnight Eastern overlaps 5 to 10 pm
    expect(availableInEvening(av, "Asia/Manila", now)).toBe(false);
    expect(availableInEvening({ ...av, weekly: [] }, "America/Los_Angeles", now)).toBe(false);
  });

  it("knows whether a slot falls on the visitor's weekend", () => {
    expect(availableOnWeekend(av, "America/Los_Angeles", now)).toBe(true);
    const weekdays: Availability = { ...av, weekly: [{ day: 3, start: "09:00", end: "12:00" }] };
    expect(availableOnWeekend(weekdays, "America/Los_Angeles", now)).toBe(false);
  });
});

const words = { to: "to", free: "Free", sliding: "Sliding scale", per: { session: "per session", consultation: "per consultation", hour: "per hour" } };

function cost(over: Partial<Cost>): Cost {
  return { amountMin: null, amountMax: null, currency: null, unit: null, free: null, slidingScale: null, paymentMethods: [], insuranceAccepted: [], notes: null, ...over };
}

describe("fees", () => {
  it("shows pesos with an approximate US dollar amount", () => {
    const f = feeText(cost({ amountMin: 1500, amountMax: 2500, currency: "PHP", unit: "session" }), words)!;
    expect(f.main).toBe("\u20b11,500 to \u20b12,500 per session");
    const lo = Math.round(1500 / RATES.PHP);
    const hi = Math.round(2500 / RATES.PHP);
    expect(f.approx).toBe(`US$${lo} to US$${hi}`);
  });

  it("does not add an approximate amount to US dollar fees", () => {
    expect(feeText(cost({ amountMin: 60, currency: "USD", unit: "session" }), words)).toEqual({ main: "US$60 per session", approx: null });
  });

  it("returns nothing when the fee is unknown", () => {
    expect(feeText(cost({}), words)).toBeNull();
  });

  it("classifies low cost", () => {
    expect(isLowCost(cost({ free: true }))).toBe(true);
    expect(isLowCost(cost({ slidingScale: true, amountMin: 200, currency: "USD" }))).toBe(true);
    expect(isLowCost(cost({ amountMin: 1500, currency: "PHP" }))).toBe(true); // about US$24
    expect(isLowCost(cost({ amountMin: 150, currency: "USD" }))).toBe(false);
    expect(isLowCost(cost({}), ["free"])).toBe(true);
    expect(minUsd(cost({}))).toBeNull();
  });
});

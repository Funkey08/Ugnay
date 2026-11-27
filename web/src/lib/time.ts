// Listed hours in the visitor's own time zone (Luxon).
import { DateTime } from "luxon";
import type { Availability, WeeklySlot } from "../types";

export const EVENING_START = 17; // 5 pm, visitor's local time
export const EVENING_END = 22; // 10 pm

export function visitorZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

function hm(s: string): [number, number] {
  const [h, m] = s.split(":").map((x) => parseInt(x, 10));
  return [h || 0, m || 0];
}

/** Luxon weekday (1 = Monday ... 7 = Sunday) from our day (0 = Sunday ... 6 = Saturday). */
function luxonWeekday(day: number): number {
  return day === 0 ? 7 : day;
}

export interface Occurrence {
  start: DateTime;
  end: DateTime;
}

/** Occurrences of a weekly slot in the week around `now` (previous, current and next week), in the provider's zone. */
function occurrences(slot: WeeklySlot, zone: string, now: DateTime): Occurrence[] {
  const out: Occurrence[] = [];
  const local = now.setZone(zone);
  const [sh, sm] = hm(slot.start);
  const [eh, em] = hm(slot.end);
  for (const weekOffset of [-1, 0, 1]) {
    const base = local.startOf("week").plus({ weeks: weekOffset }).set({ weekday: luxonWeekday(slot.day) as 1 | 2 | 3 | 4 | 5 | 6 | 7 });
    const start = base.set({ hour: sh, minute: sm, second: 0, millisecond: 0 });
    let end = base.set({ hour: eh, minute: em, second: 0, millisecond: 0 });
    if (end <= start) end = end.plus({ days: 1 });
    out.push({ start, end });
  }
  return out;
}

/** The next listed slot that has not ended yet, converted to the visitor's zone. */
export function nextSlot(av: Availability | undefined, visitor: string, now: DateTime = DateTime.now()): Occurrence | null {
  if (!av || !av.timezone || !av.weekly?.length) return null;
  let best: Occurrence | null = null;
  for (const slot of av.weekly) {
    for (const occ of occurrences(slot, av.timezone, now)) {
      if (occ.end <= now) continue;
      if (!best || occ.start < best.start) best = occ;
    }
  }
  if (!best) return null;
  return { start: best.start.setZone(visitor), end: best.end.setZone(visitor) };
}

/** True when any listed slot overlaps 5 pm to 10 pm on the same day in the visitor's zone. */
export function availableInEvening(av: Availability | undefined, visitor: string, now: DateTime = DateTime.now()): boolean {
  if (!av || !av.timezone || !av.weekly?.length) return false;
  for (const slot of av.weekly) {
    for (const occ of occurrences(slot, av.timezone, now)) {
      const s = occ.start.setZone(visitor);
      const e = occ.end.setZone(visitor);
      // Check the evening window on each visitor-local day the slot touches.
      for (let d = s.startOf("day"); d <= e; d = d.plus({ days: 1 })) {
        const evStart = d.set({ hour: EVENING_START });
        const evEnd = d.set({ hour: EVENING_END });
        if (s < evEnd && e > evStart) return true;
      }
    }
  }
  return false;
}

/** True when any listed slot falls on a Saturday or Sunday in the visitor's zone. */
export function availableOnWeekend(av: Availability | undefined, visitor: string, now: DateTime = DateTime.now()): boolean {
  if (!av || !av.timezone || !av.weekly?.length) return false;
  for (const slot of av.weekly) {
    for (const occ of occurrences(slot, av.timezone, now)) {
      const s = occ.start.setZone(visitor);
      const e = occ.end.setZone(visitor).minus({ minutes: 1 });
      if (s.weekday >= 6 || e.weekday >= 6) return true;
    }
  }
  return false;
}

export function formatSlot(occ: Occurrence, locale: string, toWord = "to"): string {
  const day = occ.start.setLocale(locale).toFormat("ccc d LLL");
  const t = (d: DateTime) => d.setLocale(locale).toLocaleString(DateTime.TIME_SIMPLE);
  return `${day}, ${t(occ.start)} ${toWord} ${t(occ.end)}`;
}

// Which club dates the day view can show and which ones admins can change.
// Pure: dates are club-local "YYYY-MM-DD" strings; the caller passes `today`.
import { addDays, isIsoDate } from "@/shared/lib/time";

/** Dates the day strip can show. `first` is null for admins: past days are open to them. */
export type DayRange = { first: string | null; last: string };

export function viewableRange(p: { today: string; windowDays: number; isAdmin: boolean }): DayRange {
  return { first: p.isAdmin ? null : p.today, last: addDays(p.today, p.windowDays) };
}

const inRange = (date: string, r: DayRange) => (r.first === null || date >= r.first) && date <= r.last;

/** Monday to Sunday of the week holding `date`. */
export function weekOf(date: string): string[] {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  const monday = addDays(date, -((weekday + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}

/**
 * The day shown without `?date=`: today for admins; otherwise the first
 * active day from today (`activeDates` sorted, within the window), or today.
 */
export function landingDate(p: { today: string; isAdmin: boolean; activeDates: string[] }): string {
  if (p.isAdmin) return p.today;
  return p.activeDates[0] ?? p.today;
}

/** The `?date=` search param → the day to show, or not ok (malformed / out of range). */
export function resolveDayParam(
  param: string | string[] | undefined,
  range: DayRange,
  landing: string,
): { ok: true; date: string } | { ok: false } {
  if (param === undefined) return { ok: true, date: landing };
  if (typeof param !== "string" || !isIsoDate(param) || !inRange(param, range)) return { ok: false };
  return { ok: true, date: param };
}

/** Targets of the ‹ › arrows: a week back / forward, clamped; null at the edge of the range. */
export function stripNav(selected: string, range: DayRange): { prev: string | null; next: string | null } {
  const week = weekOf(selected);
  const prev =
    range.first !== null && week[0]! <= range.first
      ? null
      : maxDate(addDays(selected, -7), range.first);
  const next = week[6]! >= range.last ? null : minDate(addDays(selected, 7), range.last);
  return { prev, next };
}

const maxDate = (a: string, b: string | null) => (b !== null && b > a ? b : a);
const minDate = (a: string, b: string) => (b < a ? b : a);

/** Admins may activate, deactivate or change the hours of today … today + window. */
export function canChangeDay(date: string, today: string, windowDays: number): boolean {
  return isIsoDate(date) && date >= today && date <= addDays(today, windowDays);
}

/** First and last date of the month holding `date`. */
export function monthOf(date: string): { first: string; last: string } {
  const [y, m] = date.split("-").map(Number) as [number, number];
  const first = `${date.slice(0, 7)}-01`;
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { first, last: `${date.slice(0, 7)}-${String(days).padStart(2, "0")}` };
}

/** The month holding `date` as Monday-first weeks; days of other months are null. */
export function monthGrid(date: string): (string | null)[][] {
  const { first, last } = monthOf(date);
  const weeks: (string | null)[][] = [];
  for (let monday = weekOf(first)[0]!; monday <= last; monday = addDays(monday, 7)) {
    weeks.push(weekOf(monday).map((d) => (d >= first && d <= last ? d : null)));
  }
  return weeks;
}

/** The same day of the month `months` away, clamped to that month's length. */
function shiftMonth(date: string, months: number): string {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const { last } = monthOf(target.toISOString().slice(0, 10));
  const day = Math.min(d, Number(last.slice(8)));
  return `${last.slice(0, 8)}${String(day).padStart(2, "0")}`;
}

/**
 * Targets of the month calendar's ‹ ›: the same day a month back / forward,
 * clamped into the range; null when that month is wholly outside it.
 */
export function monthNav(selected: string, range: DayRange): { prev: string | null; next: string | null } {
  const back = shiftMonth(selected, -1);
  const forward = shiftMonth(selected, 1);
  const prev =
    range.first !== null && monthOf(back).last < range.first ? null : maxDate(back, range.first);
  const next = monthOf(forward).first > range.last ? null : minDate(forward, range.last);
  return { prev, next };
}

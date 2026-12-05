// The busy count on each active day of the month calendar and day strip
// (docs/PRODUCT.md → "Day view (Home)"). Pure: the caller loads bookings
// that weren't cancelled for the dates shown, and passes `today` and `now`.
import { dateInZone } from "@/shared/lib/time";
import { isBlocking, type TimedBooking } from "./status";

export type CountedBooking = TimedBooking & { tableId: string };
/** Active tables with at least one booking (`taken`) out of active tables (`total`). */
export type BusyMark = { taken: number; total: number; full: boolean };

/**
 * A mark per active date. From today on, only blocking bookings count;
 * on past days, every booking that wasn't cancelled (how busy it was).
 * Inactive days, and a club with no active tables, get no mark.
 */
export function busyByDate(p: {
  bookings: CountedBooking[];
  activeTableIds: string[];
  activeDates: Set<string>;
  today: string;
  now: Date;
  timeZone: string;
}): Map<string, BusyMark> {
  const total = p.activeTableIds.length;
  const marks = new Map<string, BusyMark>();
  if (total === 0) return marks;

  const activeTables = new Set(p.activeTableIds);
  const takenByDate = new Map<string, Set<string>>();
  for (const b of p.bookings) {
    if (!activeTables.has(b.tableId)) continue;
    const date = dateInZone(p.timeZone, b.startsAt);
    if (!p.activeDates.has(date)) continue;
    const counts = date < p.today ? b.status !== "CANCELLED" : isBlocking(b, p.now);
    if (!counts) continue;
    const taken = takenByDate.get(date) ?? new Set<string>();
    taken.add(b.tableId);
    takenByDate.set(date, taken);
  }

  for (const date of p.activeDates) {
    const taken = takenByDate.get(date)?.size ?? 0;
    marks.set(date, { taken, total, full: taken === total });
  }
  return marks;
}

/** "5/9", or "Зайнято" (full) when every active table is taken. */
export function busyLabel(mark: BusyMark): string {
  return mark.full ? "Зайнято" : `${mark.taken}/${mark.total}`;
}

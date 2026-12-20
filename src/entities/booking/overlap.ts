// The «Перетин часу» flag (docs/adr/0003): admins may save bookings that
// overlap; every blocking booking that overlaps another blocking booking on
// the same table is flagged at read time. Pure.
import { dateInZone } from "@/shared/lib/time";
import { isBlocking, type TimedBooking } from "./status";

export type PlacedBooking = TimedBooking & { id: string; tableId: string };

/** Ids of blocking bookings that overlap another blocking booking on their table. */
export function overlappingIds(bookings: PlacedBooking[], now: Date): Set<string> {
  const byTable = new Map<string, PlacedBooking[]>();
  for (const b of bookings) {
    if (!isBlocking(b, now)) continue;
    const list = byTable.get(b.tableId) ?? [];
    list.push(b);
    byTable.set(b.tableId, list);
  }
  const ids = new Set<string>();
  // A table has a handful of bookings a day: comparing every pair is fine.
  for (const list of byTable.values()) {
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i]!;
        const b = list[j]!;
        if (a.startsAt < b.endsAt && b.startsAt < a.endsAt) {
          ids.add(a.id);
          ids.add(b.id);
        }
      }
    }
  }
  return ids;
}

/** Club-local dates that have an overlap: ⚠ in the calendar and day strip (admins). */
export function overlapDates(bookings: PlacedBooking[], now: Date, timeZone: string): Set<string> {
  const ids = overlappingIds(bookings, now);
  return new Set(bookings.filter((b) => ids.has(b.id)).map((b) => dateInZone(timeZone, b.startsAt)));
}

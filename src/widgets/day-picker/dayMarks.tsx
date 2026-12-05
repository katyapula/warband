import { busyLabel, type BusyMark } from "@/entities/booking/busy";
import { formatDate } from "@/shared/lib/time";

/** What the month calendar and the day strip mark on each date. */
export type DayMarks = {
  activeDates: Set<string>;
  /** Busy count per active date. */
  busy: Map<string, BusyMark>;
  /** Days with the member's own blocking bookings (members only). */
  ownDates: Set<string>;
  /** Admins only: pending (not expired) bookings per date. */
  pendingCounts: Map<string, number>;
  /** Admins only: inactive days that still have bookings (⚠). */
  warnDates: Set<string>;
};

export const dayHref = (date: string) => `/?date=${date}`;

/** Screen-reader label of a date with its marks. */
export function dayLabel(date: string, marks: DayMarks, today: string): string {
  const busy = marks.busy.get(date);
  const pending = marks.pendingCounts.get(date) ?? 0;
  return [
    formatDate(date, { weekday: "long", day: "numeric", month: "long" }),
    date === today && "today",
    marks.activeDates.has(date) && "open for booking",
    busy && (busy.full ? "fully booked" : `${busy.taken} of ${busy.total} tables booked`),
    marks.ownDates.has(date) && "you have a booking",
    pending > 0 && `${pending} pending`,
    marks.warnDates.has(date) && "inactive with bookings",
  ]
    .filter(Boolean)
    .join(", ");
}

/** Data attributes shared by strip and calendar cells (styled in globals.css). */
export function dayState(date: string, p: { selected: string; today: string; marks: DayMarks; viewable: boolean }) {
  return {
    "data-selected": date === p.selected || undefined,
    "data-today": date === p.today || undefined,
    "data-active": p.marks.activeDates.has(date) || undefined,
    "data-disabled": !p.viewable || undefined,
  };
}

/** Pending badge and ⚠ (corners), then the busy count and the own-booking ring. */
export function DayCellMarks({ date, marks }: { date: string; marks: DayMarks }) {
  const busy = marks.busy.get(date);
  const pending = marks.pendingCounts.get(date) ?? 0;
  return (
    <>
      {pending > 0 && (
        <span aria-hidden className="wb-day-badge">
          {pending}
        </span>
      )}
      {marks.warnDates.has(date) && (
        <span aria-hidden className="wb-day-warn">
          ⚠
        </span>
      )}
      <span aria-hidden className="wb-day-marks">
        {busy && (
          <span className="wb-day-busy" data-full={busy.full || undefined}>
            {busyLabel(busy)}
          </span>
        )}
        {marks.ownDates.has(date) && <span className="wb-day-ring" />}
      </span>
    </>
  );
}

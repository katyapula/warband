import { busyLabel, type BusyMark } from "@/entities/booking/busy";
import { count } from "@/shared/lib/plural";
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
  /** Admins only: days with overlapping bookings (⚠, docs/adr/0003). */
  overlapDates: Set<string>;
};

export const dayHref = (date: string) => `/?date=${date}`;

/** Screen-reader label of a date with its marks. */
export function dayLabel(date: string, marks: DayMarks, today: string): string {
  const busy = marks.busy.get(date);
  const pending = marks.pendingCounts.get(date) ?? 0;
  return [
    formatDate(date, { weekday: "long", day: "numeric", month: "long" }),
    date === today && "сьогодні",
    marks.activeDates.has(date) && "відкрито для бронювання",
    busy && (busy.full ? "усі столи заброньовано" : `заброньовано ${busy.taken} з ${count(busy.total, ["столу", "столів", "столів"])}`),
    marks.ownDates.has(date) && "у вас є бронювання",
    pending > 0 && `${count(pending, ["бронювання очікує", "бронювання очікують", "бронювань очікують"])}`,
    marks.warnDates.has(date) && "неактивний день із бронюваннями",
    marks.overlapDates.has(date) && "є перетин часу",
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
    "data-own": p.marks.ownDates.has(date) || undefined,
    "data-disabled": !p.viewable || undefined,
  };
}

/** Pending badge and ⚠ (corners), then the busy count. Own bookings: `data-own` on the cell. */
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
      {(marks.warnDates.has(date) || marks.overlapDates.has(date)) && (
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
      </span>
    </>
  );
}

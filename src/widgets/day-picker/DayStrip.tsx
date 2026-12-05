import { DayLink } from "./DayLink";
import { formatDate } from "@/shared/lib/time";
import { DayCellMarks, dayHref, dayLabel, dayState, type DayMarks } from "./dayMarks";

/**
 * One week (Mon–Sun) of dates with ‹ › arrows, for narrow screens. Dates
 * outside the viewable range are shown but not linked. Marks: see dayMarks.
 */
export function DayStrip({
  week,
  selected,
  today,
  isViewable,
  marks,
  prev,
  next,
}: {
  week: string[];
  selected: string;
  today: string;
  isViewable: (date: string) => boolean;
  marks: DayMarks;
  prev: string | null;
  next: string | null;
}) {
  const month = formatDate(selected, { month: "long", year: "numeric" });

  return (
    <nav aria-label="Стрічка днів" className="wb-strip">
      <div className="wb-strip-top">
        <TodayLink selected={selected} today={today} />
        <span className="wb-strip-month">{month}</span>
      </div>
      <div className="wb-strip-row">
        <Arrow target={prev} label="Попередній тиждень" glyph="‹" />
        <ol className="wb-strip-days">
          {week.map((date) => {
            const viewable = isViewable(date);
            const content = (
              <>
                <span className="wb-day-weekday">{formatDate(date, { weekday: "short" })}</span>
                <span className="wb-day-number">{formatDate(date, { day: "numeric" })}</span>
                <DayCellMarks date={date} marks={marks} />
              </>
            );
            const label = dayLabel(date, marks, today);
            const state = dayState(date, { selected, today, marks, viewable });
            return (
              <li key={date}>
                {viewable ? (
                  <DayLink
                    href={dayHref(date)}
                    aria-label={label}
                    aria-current={date === selected ? "date" : undefined}
                    className="wb-day"
                    {...state}
                  >
                    {content}
                  </DayLink>
                ) : (
                  <span aria-label={label} className="wb-day" {...state}>
                    {content}
                  </span>
                )}
              </li>
            );
          })}
        </ol>
        <Arrow target={next} label="Наступний тиждень" glyph="›" />
      </div>
    </nav>
  );
}

/** "Сьогодні" pill; inert when today is already selected. */
export function TodayLink({ selected, today }: { selected: string; today: string }) {
  return selected === today ? (
    <span aria-disabled className="wb-strip-today" data-disabled>
      Сьогодні
    </span>
  ) : (
    <DayLink href={dayHref(today)} className="wb-strip-today">
      Сьогодні
    </DayLink>
  );
}

/** ‹ or › to `target`; inert at the edge of the range. */
export function Arrow({ target, label, glyph }: { target: string | null; label: string; glyph: string }) {
  return target ? (
    <DayLink href={dayHref(target)} aria-label={label} className="wb-strip-arrow">
      {glyph}
    </DayLink>
  ) : (
    <span aria-hidden className="wb-strip-arrow" data-disabled>
      {glyph}
    </span>
  );
}

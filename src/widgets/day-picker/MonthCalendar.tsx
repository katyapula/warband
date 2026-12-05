import { DayLink } from "./DayLink";
import { formatDate } from "@/shared/lib/time";
import { Arrow, TodayLink } from "./DayStrip";
import { DayCellMarks, dayHref, dayLabel, dayState, type DayMarks } from "./dayMarks";

const WEEKDAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Нд"];

/**
 * The month holding the selected day, Monday-first, with ‹ › a month at a
 * time. Navigation only: each viewable date links to its day view.
 */
export function MonthCalendar({
  weeks,
  selected,
  today,
  isViewable,
  marks,
  prev,
  next,
}: {
  /** From `monthGrid`: Monday-first weeks, null outside the month. */
  weeks: (string | null)[][];
  selected: string;
  today: string;
  isViewable: (date: string) => boolean;
  marks: DayMarks;
  prev: string | null;
  next: string | null;
}) {
  const month = formatDate(selected, { month: "long", year: "numeric" });

  return (
    <nav aria-label="Календар" className="wb-cal">
      <div className="wb-cal-top">
        <TodayLink selected={selected} today={today} />
        <div className="wb-cal-title">
          <Arrow target={prev} label="Попередній місяць" glyph="‹" />
          <h2 className="wb-strip-month">{month}</h2>
          <Arrow target={next} label="Наступний місяць" glyph="›" />
        </div>
      </div>
      <table className="wb-cal-grid">
        <thead>
          <tr>
            {WEEKDAYS.map((d) => (
              <th key={d} scope="col">
                {d}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week.find(Boolean)}>
              {week.map((date, i) => {
                if (!date) return <td key={i} />;
                const viewable = isViewable(date);
                const state = dayState(date, { selected, today, marks, viewable });
                const label = dayLabel(date, marks, today);
                const content = (
                  <>
                    <span className="wb-day-number">{formatDate(date, { day: "numeric" })}</span>
                    <DayCellMarks date={date} marks={marks} />
                  </>
                );
                return (
                  <td key={date}>
                    {viewable ? (
                      <DayLink
                        href={dayHref(date)}
                        aria-label={label}
                        aria-current={date === selected ? "date" : undefined}
                        className="wb-day wb-cal-day"
                        {...state}
                      >
                        {content}
                      </DayLink>
                    ) : (
                      <span aria-label={label} className="wb-day wb-cal-day" {...state}>
                        {content}
                      </span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </nav>
  );
}

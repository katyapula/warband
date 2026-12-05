"use client";

import { useState, type ReactNode } from "react";

/**
 * Wide screens (≥ 992px): only the month calendar shows. Narrow screens: the
 * week strip, and a Month button that swaps it for the calendar. The parent
 * keys this by the selected date, so picking a day collapses it again.
 */
export function DayPicker({ strip, calendar }: { strip: ReactNode; calendar: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="wb-picker" data-open={open || undefined}>
      <div className="wb-picker-strip">{strip}</div>
      <button
        type="button"
        className="wb-picker-toggle"
        aria-expanded={open}
        aria-controls="month-calendar"
        onClick={() => setOpen((o) => !o)}
      >
        {open ? "Тиждень" : "Місяць"}
      </button>
      <div id="month-calendar" className="wb-picker-month">
        {calendar}
      </div>
    </div>
  );
}

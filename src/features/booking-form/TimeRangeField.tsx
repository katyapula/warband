"use client";

import { Button, Flex, Select } from "antd";
import { endChoices, startChoices, type Gap, type SlotRules } from "@/entities/booking/gaps";
import { toMinutes } from "@/shared/lib/time";

const timeLabel = (t: string) => (t === "24:00" ? "24:00 (опівночі)" : t);
const toOptions = (times: string[]) => times.map((t) => ({ value: t, label: timeLabel(t) }));
/** Keeps a value that isn't among the choices (an existing booking's time) selectable. */
const withValue = (times: string[], value: string | null) =>
  value && !times.includes(value) ? [value, ...times].sort() : times;

/**
 * Start, end and Увесь день over the day's bookable time (`gaps`). Other
 * bookings aren't taken out: the server checks them (docs/adr/0003).
 */
export function TimeRangeField({
  gaps,
  hours,
  rules,
  startTime,
  endTime,
  onChange,
  disabled = false,
  idPrefix,
}: {
  gaps: Gap[];
  /** The day's working hours; null when the day isn't active. */
  hours: { openTime: string; closeTime: string } | null;
  rules: SlotRules;
  startTime: string | null;
  endTime: string | null;
  onChange: (startTime: string | null, endTime: string | null) => void;
  disabled?: boolean;
  /** Names the selects for screen readers when a modal holds several. */
  idPrefix?: string;
}) {
  const starts = withValue(startChoices(gaps, rules), startTime);
  const ends = withValue(startTime ? endChoices(gaps, startTime, rules) : [], endTime);
  const wholeDay =
    hours !== null && gaps.some((g) => g.start === toMinutes(hours.openTime) && g.end === toMinutes(hours.closeTime));
  const label = (what: string) => (idPrefix ? `${what} · ${idPrefix}` : what);

  return (
    <Flex gap={12} align="center" wrap>
      <Select
        aria-label={label("Час початку")}
        style={{ width: 110 }}
        value={startTime}
        options={toOptions(starts)}
        disabled={disabled}
        onChange={(t: string) => {
          const next = endChoices(gaps, t, rules);
          onChange(t, endTime && next.includes(endTime) ? endTime : (next[0] ?? null));
        }}
      />
      <span aria-hidden>–</span>
      <Select
        aria-label={label("Час завершення")}
        style={{ width: 160 }}
        value={endTime}
        options={toOptions(ends)}
        disabled={disabled}
        onChange={(t: string) => onChange(startTime, t)}
      />
      <Button
        disabled={disabled || !wholeDay}
        title={wholeDay ? undefined : "Частина дня вже минула або день неактивний."}
        onClick={() => hours && onChange(hours.openTime, hours.closeTime)}
      >
        Увесь день
      </Button>
    </Flex>
  );
}

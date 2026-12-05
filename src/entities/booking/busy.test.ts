import { describe, expect, it } from "vitest";
import { localTimeToUtc } from "@/shared/lib/time";
import { busyByDate, busyLabel, type CountedBooking } from "./busy";
import type { StoredStatus } from "./status";

const timeZone = "Europe/Kyiv";
const today = "2026-12-05";
const now = localTimeToUtc(today, "15:00", timeZone);
const tables = ["t1", "t2", "t3"];

const booking = (
  tableId: string,
  date: string,
  status: StoredStatus = "APPROVED",
  start = "12:00",
  end = "20:00",
): CountedBooking => ({
  tableId,
  status,
  startsAt: localTimeToUtc(date, start, timeZone),
  endsAt: localTimeToUtc(date, end, timeZone),
});

const run = (bookings: CountedBooking[], activeDates: string[], activeTableIds = tables) =>
  busyByDate({ bookings, activeTableIds, activeDates: new Set(activeDates), today, now, timeZone });

describe("busyByDate", () => {
  it("counts tables with at least one booking, out of active tables", () => {
    const marks = run(
      [booking("t1", "2026-12-06"), booking("t1", "2026-12-06", "PENDING", "12:00", "14:00"), booking("t2", "2026-12-06")],
      ["2026-12-06"],
    );
    expect(marks.get("2026-12-06")).toEqual({ taken: 2, total: 3, full: false });
  });

  it("gives an open, empty day 0 of the total", () => {
    expect(run([], ["2026-12-07"]).get("2026-12-07")).toEqual({ taken: 0, total: 3, full: false });
  });

  it("marks a day full when every active table has a booking", () => {
    const marks = run(
      tables.map((t) => booking(t, "2026-12-06")),
      ["2026-12-06"],
    );
    expect(marks.get("2026-12-06")).toEqual({ taken: 3, total: 3, full: true });
  });

  it("gives inactive days no mark, even with bookings", () => {
    expect(run([booking("t1", "2026-12-06")], []).has("2026-12-06")).toBe(false);
  });

  it("ignores bookings on inactive tables", () => {
    const marks = run([booking("gone", "2026-12-06")], ["2026-12-06"]);
    expect(marks.get("2026-12-06")).toEqual({ taken: 0, total: 3, full: false });
  });

  it("gives no mark when the club has no active tables", () => {
    expect(run([], ["2026-12-06"], []).has("2026-12-06")).toBe(false);
  });

  it("from today on, counts only blocking bookings (not cancelled, not expired)", () => {
    const marks = run(
      [
        booking("t1", today, "CANCELLED"),
        booking("t2", today, "PENDING", "12:00", "18:00"), // started at 12:00: expired
        booking("t3", today, "PENDING", "16:00", "18:00"), // still pending
      ],
      [today],
    );
    expect(marks.get(today)).toEqual({ taken: 1, total: 3, full: false });
  });

  it("on past days, counts every booking that wasn't cancelled", () => {
    const past = "2026-12-01";
    const marks = run(
      [booking("t1", past), booking("t2", past, "PENDING"), booking("t3", past, "CANCELLED")],
      [past],
    );
    expect(marks.get(past)).toEqual({ taken: 2, total: 3, full: false });
  });

  it("files a booking under its club-local date", () => {
    // 00:30 Kyiv on the 7th is still the 6th in UTC.
    const marks = run([booking("t1", "2026-12-07", "APPROVED", "00:30", "02:00")], ["2026-12-06", "2026-12-07"]);
    expect(marks.get("2026-12-06")?.taken).toBe(0);
    expect(marks.get("2026-12-07")?.taken).toBe(1);
  });
});

describe("busyLabel", () => {
  it("reads taken/total", () => {
    expect(busyLabel({ taken: 5, total: 9, full: false })).toBe("5/9");
  });

  it("reads Зайнято (full) when every table is taken", () => {
    expect(busyLabel({ taken: 9, total: 9, full: true })).toBe("Зайнято");
  });
});

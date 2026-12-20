import { describe, expect, it } from "vitest";
import { overlapDates, overlappingIds, type PlacedBooking } from "./overlap";
import type { StoredStatus } from "./status";

const KYIV = "Europe/Kyiv";
// Now: Friday 20 Nov 2026, 15:00 Kyiv (UTC+2).
const now = new Date("2026-11-20T13:00:00Z");
/** A booking on `date` from `from` to `to` o'clock, Kyiv time. */
const b = (id: string, from: number, to: number, over: Partial<PlacedBooking> = {}): PlacedBooking => ({
  id,
  tableId: "t1",
  status: "APPROVED" as StoredStatus,
  startsAt: new Date(`2026-11-21T${String(from - 2).padStart(2, "0")}:00:00Z`),
  endsAt: new Date(`2026-11-21T${String(to - 2).padStart(2, "0")}:00:00Z`),
  ...over,
});

describe("overlappingIds", () => {
  it("flags both bookings of an overlapping pair", () => {
    expect(overlappingIds([b("a", 12, 16), b("b", 14, 18), b("c", 18, 20)], now)).toEqual(new Set(["a", "b"]));
  });

  it("doesn't flag bookings that only touch", () => {
    expect(overlappingIds([b("a", 12, 14), b("b", 14, 16)], now).size).toBe(0);
  });

  it("only compares bookings on the same table", () => {
    expect(overlappingIds([b("a", 12, 16), b("b", 14, 18, { tableId: "t2" })], now).size).toBe(0);
  });

  it("flags a booking inside a longer one, and every booking a long one covers", () => {
    expect(overlappingIds([b("day", 12, 20), b("x", 13, 14), b("y", 17, 18)], now)).toEqual(new Set(["day", "x", "y"]));
  });

  it("ignores bookings that don't block", () => {
    const cancelled = b("c", 12, 16, { status: "CANCELLED" });
    const expired = {
      ...b("e", 12, 16, { status: "PENDING" }),
      startsAt: new Date("2026-11-20T10:00:00Z"),
      endsAt: new Date("2026-11-20T14:00:00Z"),
    };
    const sameTimeAsExpired = { ...expired, id: "x", status: "APPROVED" as const };
    expect(overlappingIds([b("a", 12, 16), cancelled, expired, sameTimeAsExpired], now).size).toBe(0);
  });
});

describe("overlapDates", () => {
  it("lists the club-local dates that have an overlap", () => {
    const sunday = (id: string, from: number, to: number) => ({
      ...b(id, from, to),
      startsAt: new Date(`2026-11-22T${String(from - 2).padStart(2, "0")}:00:00Z`),
      endsAt: new Date(`2026-11-22T${String(to - 2).padStart(2, "0")}:00:00Z`),
    });
    const bookings = [b("a", 12, 16), b("b", 14, 18), sunday("c", 12, 14), sunday("d", 14, 16)];
    expect(overlapDates(bookings, now, KYIV)).toEqual(new Set(["2026-11-21"]));
  });
});

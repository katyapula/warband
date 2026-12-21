import { describe, expect, it } from "vitest";
import { shapeDayBookings, type DayBookingRow } from "./dayView";

const now = new Date("2026-11-18T10:00:00Z");
const later = (h: number) => new Date(`2026-11-20T${String(h).padStart(2, "0")}:00:00Z`);

const row = (over: Partial<DayBookingRow>): DayBookingRow => ({
  id: "b",
  tableId: "t1",
  startsAt: later(12),
  endsAt: later(14),
  status: "APPROVED",
  note: "Kill Team",
  userId: "u-other",
  username: "orkboy",
  walkInName: null,
  walkInContact: null,
  adminComment: null,
  ...over,
});

const memberBooking = row({ id: "member" });
const ownBooking = row({ id: "own", userId: "me", username: "me", status: "PENDING", startsAt: later(10), endsAt: later(11) });
const walkIn = row({ id: "walkin", userId: null, username: null, walkInName: "Bob", walkInContact: "+380…", startsAt: later(15), endsAt: later(17) });
const cancelled = row({ id: "cancelled", status: "CANCELLED" });
const expired = row({ id: "expired", status: "PENDING", startsAt: new Date("2026-11-18T09:00:00Z") });

const all = [walkIn, memberBooking, ownBooking, cancelled, expired];

describe("shapeDayBookings", () => {
  it("shows visitors blocking bookings only, with names and statuses like members, in time order", () => {
    const out = shapeDayBookings(all, null, now);
    expect(out.map((b) => [b.id, b.label, b.status])).toEqual([
      ["own", "me", "PENDING"],
      ["member", "orkboy", "APPROVED"],
      ["walkin", "Bob", "APPROVED"],
    ]);
    expect(out.every((b) => !b.isOwn)).toBe(true);
    expect(out.every((b) => b.note === null && b.walkInContact === null)).toBe(true);
  });

  it("shows members names and statuses on every booking, the note on their own only", () => {
    const out = shapeDayBookings(all, { id: "me", isAdmin: false }, now);
    expect(out.map((b) => [b.id, b.label, b.isOwn, b.status, b.note])).toEqual([
      ["own", "me", true, "PENDING", "Kill Team"],
      ["member", "orkboy", false, "APPROVED", null],
      ["walkin", "Bob", false, "APPROVED", null],
    ]);
    expect(out.every((b) => b.walkInContact === null)).toBe(true);
  });

  it("shows admins every booking with names, statuses and walk-in contact", () => {
    const out = shapeDayBookings(all, { id: "admin", isAdmin: true }, now);
    expect(out.map((b) => b.id)).toEqual(["expired", "own", "member", "cancelled", "walkin"]);
    const w = out.find((b) => b.id === "walkin")!;
    expect([w.label, w.isWalkIn, w.walkInContact, w.status]).toEqual(["Bob", true, "+380…", "APPROVED"]);
    expect(out.find((b) => b.id === "expired")!.status).toBe("EXPIRED");
  });

  it("gives admins the member behind each member booking, nobody else", () => {
    const asAdmin = shapeDayBookings(all, { id: "admin", isAdmin: true }, now);
    expect(asAdmin.find((b) => b.id === "member")!.memberId).toBe("u-other");
    expect(asAdmin.find((b) => b.id === "walkin")!.memberId).toBeNull();
    expect(shapeDayBookings(all, { id: "me", isAdmin: false }, now).every((b) => b.memberId === null)).toBe(true);
    expect(shapeDayBookings(all, null, now).every((b) => b.memberId === null)).toBe(true);
  });

  it("lets admins approve pending and edit open bookings, delete any that haven't started", () => {
    const out = shapeDayBookings(all, { id: "admin", isAdmin: true }, now);
    const flags = (id: string) => {
      const b = out.find((x) => x.id === id)!;
      return [b.canApprove, b.canEdit, b.canDelete];
    };
    expect(flags("own")).toEqual([true, true, true]); // pending
    expect(flags("member")).toEqual([false, true, true]); // approved
    expect(flags("cancelled")).toEqual([false, false, true]); // admins delete any booking
    expect(flags("expired")).toEqual([false, false, true]);
    const asMember = shapeDayBookings(all, { id: "me", isAdmin: false }, now);
    expect(asMember.some((b) => b.canApprove || b.canEdit)).toBe(false);
  });

  it("offers Delete on every booking to admins", () => {
    const asAdmin = shapeDayBookings(all, { id: "admin", isAdmin: true }, now);
    expect(asAdmin.every((b) => b.canDelete)).toBe(true); // incl. cancelled and expired
  });

  it("shows the admin comment to the booker and admins only", () => {
    const commented = [row({ id: "c", userId: "me", adminComment: "Bring dice" }), row({ id: "o", adminComment: "Moved" })];
    const asMember = shapeDayBookings(commented, { id: "me", isAdmin: false }, now);
    expect(asMember.map((b) => b.adminComment)).toEqual(["Bring dice", null]);
    expect(shapeDayBookings(commented, null, now).every((b) => b.adminComment === null)).toBe(true);
    expect(shapeDayBookings(commented, { id: "a", isAdmin: true }, now).map((b) => b.adminComment)).toEqual([
      "Bring dice",
      "Moved",
    ]);
  });

  it("lets members delete only their own bookings that haven't started", () => {
    const started = row({ id: "started", userId: "me", startsAt: new Date("2026-11-18T09:00:00Z") });
    const out = shapeDayBookings([...all, started], { id: "me", isAdmin: false }, now);
    expect(out.filter((b) => b.canDelete).map((b) => b.id)).toEqual(["own"]);
    expect(shapeDayBookings(all, null, now).some((b) => b.canDelete)).toBe(false);
  });

  it("flags blocking bookings on an inactive day for admins and the booker", () => {
    const inactive = { isActive: false };
    const asAdmin = shapeDayBookings(all, { id: "admin", isAdmin: true }, now, inactive);
    expect(asAdmin.filter((b) => b.onInactiveDay).map((b) => b.id)).toEqual(["own", "member", "walkin"]);
    const asMember = shapeDayBookings(all, { id: "me", isAdmin: false }, now, inactive);
    expect(asMember.filter((b) => b.onInactiveDay).map((b) => b.id)).toEqual(["own"]);
    expect(shapeDayBookings(all, null, now, null).some((b) => b.onInactiveDay)).toBe(false);
    expect(shapeDayBookings(all, { id: "admin", isAdmin: true }, now, { isActive: true }).some((b) => b.onInactiveDay)).toBe(false);
  });

  it("flags overlapping bookings (Перетин часу) for admins and the booker", () => {
    const mine = row({ id: "mine", userId: "me", username: "me", startsAt: later(13), endsAt: later(15) });
    const rows = [memberBooking, mine, cancelled];
    const ids = (viewer: Parameters<typeof shapeDayBookings>[1]) =>
      shapeDayBookings(rows, viewer, now).filter((b) => b.overlap).map((b) => b.id);
    expect(ids({ id: "admin", isAdmin: true })).toEqual(["member", "mine"]);
    expect(ids({ id: "me", isAdmin: false })).toEqual(["mine"]);
    expect(ids(null)).toEqual([]);
  });
});

// Derived statuses, the On inactive day flag, Needs attention and who may do
// what to a booking. Pure: everything time-dependent takes `now`.
// See docs/DOMAIN.md and docs/adr/0001.
import { dateInZone } from "@/shared/lib/time";

/** Matches the Prisma `BookingStatus` enum. */
export type StoredStatus = "PENDING" | "APPROVED" | "CANCELLED";
/** What the UI shows: stored statuses plus the two derived from time. */
export type ShownStatus = StoredStatus | "EXPIRED" | "COMPLETED";

export type TimedBooking = { status: StoredStatus; startsAt: Date; endsAt: Date };
export type OwnedBooking = TimedBooking & { userId: string | null };
export type Actor = { id: string; isAdmin: boolean };
/** The booking's `ClubDay`, or null when the date has none (inactive). */
export type DayState = { isActive: boolean } | null;

const isExpired = (b: TimedBooking, now: Date) => b.status === "PENDING" && now >= b.startsAt;
const isOpen = (b: TimedBooking) => b.status === "PENDING" || b.status === "APPROVED";
const hasStarted = (b: TimedBooking, now: Date) => now >= b.startsAt;

export function displayStatus(b: TimedBooking, now: Date): ShownStatus {
  if (isExpired(b, now)) return "EXPIRED";
  if (b.status === "APPROVED" && now >= b.endsAt) return "COMPLETED";
  return b.status;
}

/** Approved, or pending and not expired: it keeps others off the table. */
export function isBlocking(b: TimedBooking, now: Date): boolean {
  return b.status === "APPROVED" || (b.status === "PENDING" && !isExpired(b, now));
}

export function isOnInactiveDay(b: TimedBooking, day: DayState, now: Date): boolean {
  return isBlocking(b, now) && !day?.isActive;
}

/**
 * Pending (not expired), blocking on an inactive day, or overlapping another
 * booking (`overlaps`, see ./overlap) — from today onward.
 */
export function needsAttention(
  b: TimedBooking,
  day: DayState,
  now: Date,
  timeZone: string,
  overlaps = false,
): boolean {
  if (dateInZone(timeZone, b.startsAt) < dateInZone(timeZone, now)) return false;
  return (
    (b.status === "PENDING" && !isExpired(b, now)) ||
    isOnInactiveDay(b, day, now) ||
    (overlaps && isBlocking(b, now))
  );
}

export function initialStatus(actor: Actor): StoredStatus {
  return actor.isAdmin ? "APPROVED" : "PENDING";
}

/**
 * Delete (for good; there is no Cancel): admins any booking, in any state, at
 * any time; members their own pending/approved booking before it starts.
 */
export function canDelete(b: OwnedBooking, actor: Actor, now: Date): boolean {
  if (actor.isAdmin) return true;
  return b.userId !== null && b.userId === actor.id && isOpen(b) && !hasStarted(b, now);
}

/** Admins only (members cancel and book again), pending/approved, before it starts. */
export function canEdit(b: TimedBooking, actor: Actor, now: Date): boolean {
  return actor.isAdmin && isOpen(b) && !hasStarted(b, now);
}

/** Approve: admins only, pending and not expired. (Declining is Delete.) */
export function canApprove(b: TimedBooking, actor: Actor, now: Date): boolean {
  return actor.isAdmin && b.status === "PENDING" && !isExpired(b, now);
}

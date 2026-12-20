import "server-only";
import type { Prisma } from "@/generated/prisma";
import { prisma } from "@/shared/lib/prisma";
import { clubDayKey, listClubDays } from "@/entities/club/repository";
import { dateInZone, isIsoDate, timeRangeInZone, utcRangeOfDate } from "@/shared/lib/time";
import { shapeDayBookings, type DayBooking, type Viewer } from "./dayView";
import { shapeMyBookings, type MyBooking } from "./myBookings";
import { attentionSummary, pendingCountsByDate } from "./attention";
import type { CountedBooking } from "./busy";
import { outsideHours } from "./conflicts";
import type { WriteErrorCode } from "./messages";
import { overlappingIds, type PlacedBooking } from "./overlap";
import { checkBooking, checkEdit, type BookingConfig, type BookingRequest } from "./rules";
import {
  canDelete,
  canEdit,
  initialStatus,
  type Actor,
  type DayState,
  type TimedBooking,
} from "./status";

/**
 * `isBlocking` (./status.ts) as a Prisma filter: approved, or pending and
 * not yet started. Keep the two in step (docs/adr/0001).
 */
export function blockingWhere(now: Date): Prisma.BookingWhereInput {
  return {
    OR: [{ status: "APPROVED" }, { status: "PENDING", startsAt: { gt: now } }],
  };
}

/**
 * Bookings on the given tables that start on a club-local date, shaped for
 * the viewer: visitors and members get blocking bookings only, with names
 * and details hidden as `shapeDayBookings` says.
 */
export async function listDayBookings(p: {
  date: string;
  tableIds: string[];
  viewer: Viewer;
  now: Date;
  timeZone: string;
  /** The date's ClubDay, for the On inactive day flag (null = none). */
  day: DayState;
}): Promise<DayBooking[]> {
  const { start, end } = utcRangeOfDate(p.date, p.timeZone);
  const rows = await prisma.booking.findMany({
    where: {
      tableId: { in: p.tableIds },
      startsAt: { gte: start, lt: end },
      ...(p.viewer?.isAdmin ? {} : blockingWhere(p.now)),
    },
    select: {
      id: true,
      tableId: true,
      startsAt: true,
      endsAt: true,
      status: true,
      note: true,
      userId: true,
      walkInName: true,
      walkInContact: true,
      adminComment: true,
      user: { select: { username: true } },
    },
  });
  return shapeDayBookings(
    rows.map(({ user, ...b }) => ({ ...b, username: user?.username ?? null })),
    p.viewer,
    p.now,
    p.day,
  );
}

/** Club-local dates from `first` to `last` on which the member has a blocking booking. */
export async function listOwnBookingDates(p: {
  userId: string;
  first: string;
  last: string;
  now: Date;
  timeZone: string;
}): Promise<Set<string>> {
  const rows = await prisma.booking.findMany({
    where: {
      userId: p.userId,
      startsAt: {
        gte: utcRangeOfDate(p.first, p.timeZone).start,
        lt: utcRangeOfDate(p.last, p.timeZone).end,
      },
      ...blockingWhere(p.now),
    },
    select: { startsAt: true },
  });
  return new Set(rows.map((r) => dateInZone(p.timeZone, r.startsAt)));
}

/** Why a write was refused: a failed booking check, or a state problem. */
export type WriteError = WriteErrorCode;
export type WriteResult = { ok: true } | { ok: false; errors: WriteError[] };

type Tx = Prisma.TransactionClient;

/** What the checks need, loaded once for every table and date of a write. */
type Loaded = {
  tables: Map<string, { id: string; name: string; isActive: boolean }>;
  clubDays: Map<string, { isActive: boolean; openTime: string; closeTime: string }>;
  existing: Map<string, (TimedBooking & { id: string })[]>;
};

/**
 * Locks the tables' rows in id order, then loads each table, the dates'
 * ClubDays and the tables' blocking bookings around those dates. Every write
 * that creates or moves a booking goes through here, inside its transaction,
 * so bookings for one table are written one after the other; the fixed order
 * keeps two requests on overlapping sets of tables from deadlocking
 * (docs/DOMAIN.md → "Preventing double booking").
 */
async function lockAndLoad(tx: Tx, tableIds: string[], dates: string[], now: Date, timeZone: string): Promise<Loaded> {
  const ids = [...new Set(tableIds)].sort();
  const valid = [...new Set(dates.filter(isIsoDate))].sort();
  const rows = ids.length
    ? await tx.$queryRaw<{ id: string; name: string; isActive: boolean }[]>`
        SELECT "id", "name", "isActive" FROM "Table" WHERE "id" = ANY(${ids}) ORDER BY "id" FOR UPDATE`
    : [];
  const tables = new Map(rows.map((t) => [t.id, t]));
  const existing = new Map<string, (TimedBooking & { id: string })[]>(rows.map((t) => [t.id, []]));
  if (!valid.length) return { tables, clubDays: new Map(), existing };
  const [days, bookings] = await Promise.all([
    tx.clubDay.findMany({ where: { date: { in: valid.map(clubDayKey) } } }),
    rows.length
      ? tx.booking.findMany({
          where: {
            tableId: { in: rows.map((t) => t.id) },
            startsAt: { lt: utcRangeOfDate(valid.at(-1)!, timeZone).end },
            endsAt: { gt: utcRangeOfDate(valid[0]!, timeZone).start },
            ...blockingWhere(now),
          },
          select: { id: true, tableId: true, status: true, startsAt: true, endsAt: true },
        })
      : [],
  ]);
  for (const { tableId, ...b } of bookings) existing.get(tableId)?.push(b);
  const clubDays = new Map(days.map((d) => [d.date.toISOString().slice(0, 10), d]));
  return { tables, clubDays, existing };
}

/** The rule context for one table and date from what `lockAndLoad` loaded. */
function contextFor(loaded: Loaded, tableId: string, date: string, ignore: Set<string> = new Set()) {
  return {
    table: loaded.tables.get(tableId) ?? null,
    clubDay: loaded.clubDays.get(date) ?? null,
    existing: (loaded.existing.get(tableId) ?? []).filter((b) => !ignore.has(b.id)),
  };
}

/** Who a booking is for: a member's id, or a walk-in's name and contact. */
export type BookerData = { userId: string } | { walkInName: string; walkInContact: string | null };

/** A refused write on several tables: each table's errors (empty if it was fine). */
export type TablesWriteResult = { ok: true; count: number } | { ok: false; byTable: { table: string; errors: WriteError[] }[] };

/**
 * Books the same date and time on every table (docs/adr/0003), all or none:
 * one ordinary booking per table, after every booking check. Members' bookings
 * start pending and may not overlap; admins' start approved and may overlap
 * (the overlap is flagged on read).
 */
export async function createBookings(p: {
  tableIds: string[];
  date: string;
  startTime: string;
  endTime: string;
  note: string | null;
  booker: BookerData;
  adminComment?: string | null;
  actor: Actor;
  now: Date;
  config: BookingConfig;
}): Promise<TablesWriteResult> {
  const { now, config } = p;
  const tableIds = [...new Set(p.tableIds)];
  return prisma.$transaction(async (tx): Promise<TablesWriteResult> => {
    const loaded = await lockAndLoad(tx, tableIds, [p.date], now, config.timeZone);
    const checks = tableIds.map((tableId) => ({
      tableId,
      result: checkBooking(
        { tableId, date: p.date, startTime: p.startTime, endTime: p.endTime },
        { now, config, allowOverlap: p.actor.isAdmin, ...contextFor(loaded, tableId, p.date) },
      ),
    }));
    const tableName = (id: string) => loaded.tables.get(id)?.name ?? "Стіл";
    if (checks.some((c) => !c.result.ok))
      return {
        ok: false,
        byTable: checks.map((c) => ({ table: tableName(c.tableId), errors: c.result.ok ? [] : c.result.errors })),
      };
    if ("userId" in p.booker) {
      const exists = await tx.user.findUnique({ where: { id: p.booker.userId }, select: { id: true } });
      if (!exists) return { ok: false, byTable: tableIds.map((id) => ({ table: tableName(id), errors: ["MEMBER_NOT_FOUND"] })) };
    }
    const { count } = await tx.booking.createMany({
      data: checks.map((c) => ({
        tableId: c.tableId,
        startsAt: c.result.ok ? c.result.startsAt : now,
        endsAt: c.result.ok ? c.result.endsAt : now,
        note: p.note,
        adminComment: p.adminComment ?? null,
        status: initialStatus(p.actor),
        ...p.booker,
      })),
    });
    return { ok: true, count };
  });
}

/** One booking's form in the admin edit modal. */
export type BookingEdit = {
  id: string;
  request: BookingRequest;
  note: string | null;
  adminComment: string | null;
  /** Walk-in bookings only; the member of a booking can't change. */
  walkIn: { name: string; contact: string | null } | null | undefined;
};

export type SaveResult = { ok: true } | { ok: false; byBooking: { id: string; errors: WriteError[] }[] };

/**
 * The admin edit modal's Зберегти (docs/adr/0003): edits and deletes of a
 * table's bookings in one transaction, all or none. A booking that can still
 * be edited (`canEdit`) is re-checked when it moves (`checkEdit`), overlaps
 * allowed; one that can't (started, expired, completed, cancelled) only takes
 * the admin comment. Status and member never change.
 */
export async function saveBookings(p: {
  edits: BookingEdit[];
  deletes: string[];
  actor: Actor;
  now: Date;
  config: BookingConfig;
}): Promise<SaveResult> {
  const { now, config } = p;
  const deletes = new Set(p.deletes);
  const edits = p.edits.filter((e) => !deletes.has(e.id));
  return prisma.$transaction(async (tx): Promise<SaveResult> => {
    const currents = await tx.booking.findMany({
      where: { id: { in: edits.map((e) => e.id) } },
      select: { id: true, tableId: true, startsAt: true, endsAt: true, status: true, userId: true },
    });
    const byId = new Map(currents.map((c) => [c.id, c]));
    const loaded = await lockAndLoad(
      tx,
      [...edits.map((e) => e.request.tableId), ...currents.map((c) => c.tableId)],
      edits.map((e) => e.request.date),
      now,
      config.timeZone,
    );

    const writes: Prisma.PrismaPromise<unknown>[] = [];
    const failed: { id: string; errors: WriteError[] }[] = [];
    for (const e of edits) {
      const current = byId.get(e.id);
      if (!current) {
        failed.push({ id: e.id, errors: ["NOT_FOUND"] });
        continue;
      }
      if (!canEdit(current, p.actor, now)) {
        writes.push(tx.booking.update({ where: { id: e.id }, data: { adminComment: e.adminComment } }));
        continue;
      }
      const result = checkEdit(current, e.request, {
        now,
        config,
        allowOverlap: true,
        ...contextFor(loaded, e.request.tableId, e.request.date, deletes),
      });
      if (!result.ok) {
        failed.push({ id: e.id, errors: result.errors });
        continue;
      }
      const isWalkIn = current.userId === null;
      writes.push(
        tx.booking.update({
          where: { id: e.id },
          data: {
            tableId: e.request.tableId,
            startsAt: result.startsAt,
            endsAt: result.endsAt,
            note: e.note,
            adminComment: e.adminComment,
            ...(isWalkIn && e.walkIn ? { walkInName: e.walkIn.name, walkInContact: e.walkIn.contact } : {}),
          },
        }),
      );
    }
    if (failed.length) return { ok: false, byBooking: failed };
    if (deletes.size) await tx.booking.deleteMany({ where: { id: { in: [...deletes] } } });
    await Promise.all(writes);
    return { ok: true };
  });
}

/**
 * Deletes a booking for good if the actor may (`canDelete`): admins any
 * booking, members their own open one before it starts. Nothing is kept.
 * (My bookings; the day view deletes whole tables, `deleteOnTables`.)
 */
export async function deleteBooking(p: { id: string; actor: Actor; now: Date }): Promise<WriteResult> {
  const booking = await prisma.booking.findUnique({
    where: { id: p.id },
    select: { status: true, startsAt: true, endsAt: true, userId: true },
  });
  if (!booking) return { ok: false, errors: ["NOT_FOUND"] };
  if (!canDelete(booking, p.actor, p.now)) return { ok: false, errors: ["NOT_ALLOWED"] };
  // A member's delete is conditional on the state just checked, so a booking
  // that an admin changed or that started meanwhile isn't deleted.
  const { count } = await prisma.booking.deleteMany({
    where: p.actor.isAdmin ? { id: p.id } : { id: p.id, status: booking.status, startsAt: { gt: p.now } },
  });
  return count ? { ok: true } : { ok: false, errors: [p.actor.isAdmin ? "NOT_FOUND" : "NOT_ALLOWED"] };
}

/**
 * The panel's Видалити (docs/adr/0003): admins delete every booking on the
 * tables that starts on the date, in any state; members their own
 * pending/approved ones that haven't started (`canDelete` as a filter).
 * Returns how many went.
 */
export async function deleteOnTables(p: {
  tableIds: string[];
  date: string;
  actor: Actor;
  now: Date;
  timeZone: string;
}): Promise<number> {
  if (!isIsoDate(p.date) || !p.tableIds.length) return 0;
  const { start, end } = utcRangeOfDate(p.date, p.timeZone);
  const { count } = await prisma.booking.deleteMany({
    where: {
      tableId: { in: p.tableIds },
      startsAt: { gte: start, lt: end },
      ...(p.actor.isAdmin
        ? {}
        : { userId: p.actor.id, status: { in: ["PENDING", "APPROVED"] }, AND: [{ startsAt: { gt: p.now } }] }),
    },
  });
  return count;
}

/**
 * The panel's Підтвердити (admins): approves every pending booking on the
 * tables that starts on the date and hasn't expired (`canApprove` as a
 * filter). Returns how many.
 */
export async function approveOnTables(p: { tableIds: string[]; date: string; now: Date; timeZone: string }): Promise<number> {
  if (!isIsoDate(p.date) || !p.tableIds.length) return 0;
  const { start, end } = utcRangeOfDate(p.date, p.timeZone);
  const { count } = await prisma.booking.updateMany({
    where: {
      tableId: { in: p.tableIds },
      status: "PENDING",
      AND: [{ startsAt: { gte: start, lt: end } }, { startsAt: { gt: p.now } }],
    },
    data: { status: "APPROVED" },
  });
  return count;
}

/** Bookings from today onward that could need attention, with their days' state. */
async function loadAttentionCandidates(now: Date, timeZone: string) {
  const today = dateInZone(timeZone, now);
  const rows = await prisma.booking.findMany({
    where: { startsAt: { gte: utcRangeOfDate(today, timeZone).start }, ...blockingWhere(now) },
    select: { id: true, tableId: true, status: true, startsAt: true, endsAt: true },
  });
  const dates = rows.map((r) => dateInZone(timeZone, r.startsAt)).sort();
  const days = new Map<string, DayState>();
  if (dates.length) {
    for (const d of await listClubDays(dates[0]!, dates.at(-1)!)) days.set(d.date, { isActive: d.isActive });
  }
  return { rows, days };
}

/** Needs attention (N) for the admin nav: the count and the next day with one. */
export async function getAttentionSummary(now: Date, timeZone: string) {
  const { rows, days } = await loadAttentionCandidates(now, timeZone);
  return attentionSummary(rows, days, now, timeZone);
}

/** Pending (not expired) bookings per club-local date from `first` to `last`. */
export async function listPendingCounts(p: {
  first: string;
  last: string;
  now: Date;
  timeZone: string;
}): Promise<Map<string, number>> {
  const rows = await prisma.booking.findMany({
    where: {
      status: "PENDING",
      startsAt: {
        gt: p.now,
        gte: utcRangeOfDate(p.first, p.timeZone).start,
        lt: utcRangeOfDate(p.last, p.timeZone).end,
      },
    },
    select: { status: true, startsAt: true, endsAt: true },
  });
  return pendingCountsByDate(rows, p.now, p.timeZone);
}

/** The member's own bookings (any status, any date), shaped for My bookings. */
export async function listMyBookings(p: {
  actor: Actor;
  now: Date;
  timeZone: string;
}): Promise<{ upcoming: MyBooking[]; past: MyBooking[] }> {
  const rows = await prisma.booking.findMany({
    where: { userId: p.actor.id },
    select: {
      id: true,
      startsAt: true,
      endsAt: true,
      status: true,
      note: true,
      adminComment: true,
      userId: true,
      tableId: true,
      table: { select: { name: true } },
    },
  });
  // Club days and overlaps only matter for the flags on upcoming bookings.
  const upcoming = rows.filter((r) => r.endsAt > p.now);
  const upcomingDates = upcoming.map((r) => dateInZone(p.timeZone, r.startsAt)).sort();
  const days = new Map<string, DayState>();
  let overlapIds = new Set<string>();
  if (upcoming.length) {
    const from = new Date(Math.min(...upcoming.map((r) => r.startsAt.getTime())));
    const to = new Date(Math.max(...upcoming.map((r) => r.endsAt.getTime())));
    const [clubDays, around] = await Promise.all([
      listClubDays(upcomingDates[0]!, upcomingDates.at(-1)!),
      prisma.booking.findMany({
        where: {
          tableId: { in: [...new Set(upcoming.map((r) => r.tableId))] },
          startsAt: { lt: to },
          endsAt: { gt: from },
          ...blockingWhere(p.now),
        },
        select: { id: true, tableId: true, status: true, startsAt: true, endsAt: true },
      }),
    ]);
    for (const d of clubDays) days.set(d.date, { isActive: d.isActive });
    overlapIds = overlappingIds(around, p.now);
  }
  return shapeMyBookings(
    rows.map(({ table, ...b }) => ({ ...b, tableName: table.name })),
    days,
    p.actor,
    p.now,
    p.timeZone,
    overlapIds,
  );
}

/** Blocking bookings starting from `first` to `last` (club-local dates). */
export function listBlockingInRange(p: {
  first: string;
  last: string;
  now: Date;
  timeZone: string;
}): Promise<PlacedBooking[]> {
  return prisma.booking.findMany({
    where: {
      startsAt: {
        gte: utcRangeOfDate(p.first, p.timeZone).start,
        lt: utcRangeOfDate(p.last, p.timeZone).end,
      },
      ...blockingWhere(p.now),
    },
    select: { id: true, tableId: true, status: true, startsAt: true, endsAt: true },
  });
}

/** Bookings that weren't cancelled, starting from `first` to `last`: input to `busyByDate`. */
export function listCountedBookings(p: { first: string; last: string; timeZone: string }): Promise<CountedBooking[]> {
  return prisma.booking.findMany({
    where: {
      status: { not: "CANCELLED" },
      startsAt: {
        gte: utcRangeOfDate(p.first, p.timeZone).start,
        lt: utcRangeOfDate(p.last, p.timeZone).end,
      },
    },
    select: { tableId: true, status: true, startsAt: true, endsAt: true },
  });
}

export type HoursConflict = { id: string; tableName: string; time: string; booker: string };

/** Blocking bookings on a date that new working hours would leave outside (Edit hours confirmation). */
export async function listHoursConflicts(p: {
  date: string;
  hours: { openTime: string; closeTime: string };
  now: Date;
  timeZone: string;
}): Promise<HoursConflict[]> {
  const { start, end } = utcRangeOfDate(p.date, p.timeZone);
  const rows = await prisma.booking.findMany({
    where: { startsAt: { gte: start, lt: end }, ...blockingWhere(p.now) },
    select: {
      id: true,
      status: true,
      startsAt: true,
      endsAt: true,
      walkInName: true,
      table: { select: { name: true } },
      user: { select: { username: true } },
    },
  });
  return outsideHours(rows, p.date, p.hours, p.now, p.timeZone).map((b) => ({
    id: b.id,
    tableName: b.table.name,
    time: timeRangeInZone(b.startsAt, b.endsAt, p.timeZone),
    booker: b.user?.username ?? b.walkInName ?? "Гість",
  }));
}

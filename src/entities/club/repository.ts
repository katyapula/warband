import "server-only";
import { unstable_cache } from "next/cache";
import { prisma } from "@/shared/lib/prisma";
import type { ClubInfo, WorkingHours } from "./model";

const SETTINGS_ID = 1;

/**
 * Cache tags for the reads below. They change rarely and are the same for
 * every viewer, so they're cached across requests; every write here must be
 * followed by `revalidateTag` with the matching tag (the server actions do it).
 */
export const CLUB_SETTINGS_TAG = "club-settings";
export const CLUB_DAYS_TAG = "club-days";

export type ClubSettingsView = { info: ClubInfo; defaultHours: WorkingHours };

/** The singleton club row, seeded by migration `20261115000000_seed_club_settings`. Cached. */
export const getClubSettings = unstable_cache(
  async (): Promise<ClubSettingsView> => {
    const row = await prisma.clubSettings.findUnique({ where: { id: SETTINGS_ID } });
    if (!row) throw new Error("Club settings row is missing. Run `npm run db:migrate`.");
    return {
      info: { name: row.name, location: row.location, description: row.description },
      defaultHours: { openTime: row.defaultOpenTime, closeTime: row.defaultCloseTime },
    };
  },
  ["club-settings"],
  { tags: [CLUB_SETTINGS_TAG] },
);

export async function updateClubInfo(info: ClubInfo): Promise<void> {
  await prisma.clubSettings.update({ where: { id: SETTINGS_ID }, data: info });
}

/** Only prefills days activated later; never touches club days or bookings. */
export async function updateDefaultHours(hours: WorkingHours): Promise<void> {
  await prisma.clubSettings.update({
    where: { id: SETTINGS_ID },
    data: { defaultOpenTime: hours.openTime, defaultCloseTime: hours.closeTime },
  });
}

// ---------- Club days ----------

/** A club day as the app sees it: `date` is the club-local "YYYY-MM-DD". */
export type ClubDayView = WorkingHours & { date: string; isActive: boolean };

// `ClubDay.date` is a Postgres DATE; Prisma reads and writes it as UTC midnight.
/** A club-local "YYYY-MM-DD" as the value Prisma stores in `ClubDay.date`. */
export const clubDayKey = (date: string) => new Date(`${date}T00:00:00Z`);
const toDb = clubDayKey;
const fromDb = (date: Date) => date.toISOString().slice(0, 10);

/**
 * Club day rows (active or not) from `first` to `last`, inclusive, by date.
 * Cached per range. Booking writes don't use this: `lockAndCheck` reads the
 * day inside its transaction.
 */
export const listClubDays = unstable_cache(
  async (first: string, last: string): Promise<ClubDayView[]> => {
    const rows = await prisma.clubDay.findMany({
      where: { date: { gte: toDb(first), lte: toDb(last) } },
      orderBy: { date: "asc" },
    });
    return rows.map((r) => ({
      date: fromDb(r.date),
      isActive: r.isActive,
      openTime: r.openTime,
      closeTime: r.closeTime,
    }));
  },
  ["club-days"],
  { tags: [CLUB_DAYS_TAG] },
);

/** Creates the day or re-activates it, with these hours. */
export async function activateClubDay(date: string, hours: WorkingHours): Promise<void> {
  await prisma.clubDay.upsert({
    where: { date: toDb(date) },
    create: { date: toDb(date), isActive: true, ...hours },
    update: { isActive: true, ...hours },
  });
}

/** Changes the hours of an active day. False if the day isn't active. */
export async function updateClubDayHours(date: string, hours: WorkingHours): Promise<boolean> {
  const { count } = await prisma.clubDay.updateMany({
    where: { date: toDb(date), isActive: true },
    data: hours,
  });
  return count > 0;
}

/** Keeps the row and its hours so re-activating restores them. False if it wasn't active. */
export async function deactivateClubDay(date: string): Promise<boolean> {
  const { count } = await prisma.clubDay.updateMany({
    where: { date: toDb(date), isActive: true },
    data: { isActive: false },
  });
  return count > 0;
}

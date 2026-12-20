"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { adminCreateSchema, adminSaveSchema, tableIdsSchema } from "@/entities/booking/adminInput";
import { tableErrorMessages, writeErrorMessage } from "@/entities/booking/messages";
import { createBookings, saveBookings, type TablesWriteResult } from "@/entities/booking/repository";
import { BOOKING_NOTE_MAX, type BookingConfig } from "@/entities/booking/rules";
import { getConfig } from "@/shared/config";
import { AuthError, requireAdmin, requireMember, type Member } from "@/shared/lib/auth/session";
import { isAdmin } from "@/shared/lib/auth/roles";

export type BookingFormResult = { ok: true; count: number } | { ok: false; errors: string[] };

function bookingConfig(): BookingConfig {
  const { clubTimeZone, bookingWindowDays, slotStepMinutes, minBookingMinutes } = getConfig();
  return { timeZone: clubTimeZone, bookingWindowDays, slotStepMinutes, minBookingMinutes };
}

async function guard(admin: boolean): Promise<Member | { ok: false; errors: string[] }> {
  try {
    return admin ? await requireAdmin() : await requireMember();
  } catch (e) {
    if (e instanceof AuthError) return { ok: false, errors: [e.message] };
    throw e;
  }
}

function done(result: TablesWriteResult, config: BookingConfig): BookingFormResult {
  if (!result.ok) return { ok: false, errors: tableErrorMessages(result.byTable, config) };
  revalidatePath("/", "layout"); // day view, My bookings and the Needs attention count
  return { ok: true, count: result.count };
}

const memberSchema = z.object({
  tableIds: tableIdsSchema,
  date: z.string(),
  startTime: z.string(),
  endTime: z.string(),
  note: z
    .string()
    .trim()
    .max(BOOKING_NOTE_MAX, `Нотатка: щонайбільше ${BOOKING_NOTE_MAX} символів.`)
    .nullish()
    .transform((n) => n || null),
});

/** A member books the selected tables for themselves, all or none; they start pending. */
export async function createBookingAction(input: unknown): Promise<BookingFormResult> {
  const member = await guard(false);
  if ("ok" in member) return member;
  const parsed = memberSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errors: parsed.error.issues.map((i) => i.message) };
  const { note, ...request } = parsed.data;
  const config = bookingConfig();
  const result = await createBookings({
    ...request,
    note,
    booker: { userId: member.id },
    actor: { id: member.id, isAdmin: isAdmin(member.role) },
    now: new Date(),
    config,
  });
  return done(result, config);
}

/** Admin Забронювати: for themselves, a member or a walk-in; approved; may overlap. */
export async function adminCreateBookingAction(input: unknown): Promise<BookingFormResult> {
  const admin = await guard(true);
  if ("ok" in admin) return admin;
  const parsed = adminCreateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errors: parsed.error.issues.map((i) => i.message) };
  const { note, adminComment, booker, ...request } = parsed.data;
  const config = bookingConfig();
  const result = await createBookings({
    ...request,
    note,
    adminComment,
    booker:
      booker.kind === "member"
        ? { userId: booker.id }
        : { walkInName: booker.name, walkInContact: booker.contact },
    actor: { id: admin.id, isAdmin: true },
    now: new Date(),
    config,
  });
  return done(result, config);
}

/** The edit modal's result: messages per booking id, plus any not tied to one. */
export type SaveFormResult = { ok: true } | { ok: false; errors: string[]; byBooking: Record<string, string[]> };

/**
 * The admin edit modal's Зберегти: every booking of a table (edits keep the
 * status and the member; overlaps are saved and flagged) and the ones marked
 * for deletion, all or none.
 */
export async function saveTableBookingsAction(input: unknown): Promise<SaveFormResult> {
  const admin = await guard(true);
  if ("ok" in admin) return { ...admin, byBooking: {} };
  const parsed = adminSaveSchema.safeParse(input);
  if (!parsed.success) {
    const raw = input as { edits?: { id?: unknown }[] } | null;
    const byBooking: Record<string, string[]> = {};
    const errors: string[] = [];
    for (const issue of parsed.error.issues) {
      const [list, index] = issue.path;
      const id = list === "edits" && typeof index === "number" ? raw?.edits?.[index]?.id : undefined;
      if (typeof id === "string") (byBooking[id] ??= []).push(issue.message);
      else errors.push(issue.message);
    }
    return { ok: false, errors, byBooking };
  }
  const config = bookingConfig();
  const result = await saveBookings({
    edits: parsed.data.edits.map(({ id, note, adminComment, walkIn, ...request }) => ({
      id,
      request,
      note,
      adminComment,
      walkIn,
    })),
    deletes: parsed.data.deletes,
    actor: { id: admin.id, isAdmin: true },
    now: new Date(),
    config,
  });
  if (!result.ok)
    return {
      ok: false,
      errors: [],
      byBooking: Object.fromEntries(result.byBooking.map((b) => [b.id, b.errors.map((e) => writeErrorMessage(e, config))])),
    };
  revalidatePath("/", "layout");
  return { ok: true };
}

import { z } from "zod";
import { fromMinutes, toMinutes } from "@/shared/lib/time";

export const CLUB_NAME_MAX = 80;
export const CLUB_LOCATION_MAX = 200;
export const CLUB_DESCRIPTION_MAX = 2000;

type FieldErrors<T> = Partial<Record<keyof T, string>>;

function firstErrors<T>(issues: z.core.$ZodIssue[], fields: (keyof T)[]): FieldErrors<T> {
  const out: FieldErrors<T> = {};
  for (const issue of issues) {
    const field = issue.path[0] as keyof T;
    if (fields.includes(field) && !out[field]) out[field] = issue.message;
  }
  return out;
}

// ---------- Club info ----------

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, { error: `${label}: щонайбільше ${max} символів.` })
    .nullish()
    .transform((v) => v ?? "");

export const clubInfoSchema = z.object({
  name: z
    .string({ error: "Вкажіть назву." })
    .trim()
    .min(1, { error: "Вкажіть назву." })
    .max(CLUB_NAME_MAX, { error: `Назва: щонайбільше ${CLUB_NAME_MAX} символів.` }),
  location: optionalText(CLUB_LOCATION_MAX, "Адреса"),
  description: optionalText(CLUB_DESCRIPTION_MAX, "Опис"),
});

export type ClubInfo = z.infer<typeof clubInfoSchema>;

export function parseClubInfo(
  raw: unknown,
): { ok: true; data: ClubInfo } | { ok: false; fieldErrors: FieldErrors<ClubInfo> } {
  const result = clubInfoSchema.safeParse(raw);
  if (result.success) return { ok: true, data: result.data };
  return {
    ok: false,
    fieldErrors: firstErrors<ClubInfo>(result.error.issues, ["name", "location", "description"]),
  };
}

// ---------- Working hours ----------

/** A day's working hours. "HH:mm" in the club time zone; closing may be "24:00" (midnight). */
export type WorkingHours = { openTime: string; closeTime: string };

/** Times an admin can pick: opening 00:00 … last step, closing first step … 24:00. */
export function timeChoices(slotStepMinutes: number): { open: string[]; close: string[] } {
  const all: string[] = [];
  for (let m = 0; m <= 24 * 60; m += slotStepMinutes) all.push(fromMinutes(m));
  return { open: all.slice(0, -1), close: all.slice(1) };
}

export type HoursRules = { slotStepMinutes: number; minBookingMinutes: number };

const hoursInputSchema = z.object({
  openTime: z.string().nullish(),
  closeTime: z.string().nullish(),
});

/**
 * Checks one day's working hours (the club default, or an activated day):
 * times on the step, opening before closing, closing by midnight, and room
 * for at least one minimum-length booking.
 */
export function validateWorkingHours(
  raw: unknown,
  rules: HoursRules,
): { ok: true; data: WorkingHours } | { ok: false; error: string } {
  const parsed = hoursInputSchema.safeParse(raw);
  const open = parsed.success && parsed.data.openTime ? toMinutes(parsed.data.openTime) : null;
  const close = parsed.success && parsed.data.closeTime ? toMinutes(parsed.data.closeTime) : null;

  if (open === null || close === null || open === 24 * 60) {
    return { ok: false, error: "Оберіть час відкриття й закриття." };
  }
  if (open % rules.slotStepMinutes || close % rules.slotStepMinutes) {
    return { ok: false, error: `Час має бути кратний ${rules.slotStepMinutes} хв.` };
  }
  if (close <= open) {
    return { ok: false, error: "Закриття має бути пізніше за відкриття (не пізніше опівночі)." };
  }
  if (close - open < rules.minBookingMinutes) {
    return { ok: false, error: `Клуб має працювати щонайменше ${rules.minBookingMinutes} хв.` };
  }
  return { ok: true, data: { openTime: fromMinutes(open), closeTime: fromMinutes(close) } };
}

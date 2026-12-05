"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { parseClubInfo, validateWorkingHours, type ClubInfo } from "@/entities/club/model";
import { CLUB_SETTINGS_TAG, updateClubInfo, updateDefaultHours } from "@/entities/club/repository";
import { getConfig } from "@/shared/config";
import { AuthError, requireAdmin } from "@/shared/lib/auth/session";

type Failure<F = never> = { ok: false; error: string; fieldErrors?: F };
export type ClubInfoResult = { ok: true } | Failure<Partial<Record<keyof ClubInfo, string>>>;
export type DefaultHoursResult = { ok: true } | Failure;

async function guard(): Promise<Failure | null> {
  try {
    await requireAdmin();
    return null;
  } catch (e) {
    if (e instanceof AuthError) return { ok: false, error: e.message };
    throw e;
  }
}

export async function updateClubInfoAction(raw: unknown): Promise<ClubInfoResult> {
  const denied = await guard();
  if (denied) return denied;

  const parsed = parseClubInfo(raw);
  if (!parsed.ok)
    return { ok: false, error: "Перевірте виділені поля.", fieldErrors: parsed.fieldErrors };

  await updateClubInfo(parsed.data);
  revalidateTag(CLUB_SETTINGS_TAG);
  revalidatePath("/admin/settings");
  revalidatePath("/about");
  revalidatePath("/");
  return { ok: true };
}

export async function updateDefaultHoursAction(raw: unknown): Promise<DefaultHoursResult> {
  const denied = await guard();
  if (denied) return denied;

  const { slotStepMinutes, minBookingMinutes } = getConfig();
  const result = validateWorkingHours(raw, { slotStepMinutes, minBookingMinutes });
  if (!result.ok) return result;

  await updateDefaultHours(result.data);
  revalidateTag(CLUB_SETTINGS_TAG);
  revalidatePath("/admin/settings");
  revalidatePath("/"); // admin day controls prefill inactive days with the default hours
  return { ok: true };
}

"use server";

import { revalidatePath } from "next/cache";
import { deleteBooking } from "@/entities/booking/repository";
import { AuthError, requireMember } from "@/shared/lib/auth/session";
import { isAdmin } from "@/shared/lib/auth/roles";

export type DeleteBookingResult = { ok: true } | { ok: false; error: string };

/**
 * Deletes a booking for good: members their own pending/approved booking
 * before it starts, admins any booking (see `canDelete`).
 */
export async function deleteBookingAction(input: { id?: unknown }): Promise<DeleteBookingResult> {
  let member;
  try {
    member = await requireMember();
  } catch (e) {
    if (e instanceof AuthError) return { ok: false, error: e.message };
    throw e;
  }
  if (typeof input?.id !== "string") return { ok: false, error: "Бронювання не знайдено." };

  const result = await deleteBooking({
    id: input.id,
    actor: { id: member.id, isAdmin: isAdmin(member.role) },
    now: new Date(),
  });
  if (!result.ok) {
    return {
      ok: false,
      error:
        result.errors[0] === "NOT_FOUND"
          ? "Бронювання не знайдено. Можливо, його вже видалено."
          : "Це бронювання вже не можна видалити. Оновіть сторінку.",
    };
  }
  revalidatePath("/", "layout"); // day view, My bookings and the Needs attention count
  return { ok: true };
}

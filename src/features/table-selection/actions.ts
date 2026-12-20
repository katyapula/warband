"use server";

import { revalidatePath } from "next/cache";
import { tableIdsSchema } from "@/entities/booking/adminInput";
import { approveOnTables, deleteOnTables } from "@/entities/booking/repository";
import { getConfig } from "@/shared/config";
import { AuthError, requireAdmin, requireMember } from "@/shared/lib/auth/session";
import { isAdmin } from "@/shared/lib/auth/roles";
import { count as plural } from "@/shared/lib/plural";

/** What the panel shows after an action: a success or an info message. */
export type PanelResult = { ok: true; message: string } | { ok: false; error: string };

type Input = { tableIds?: unknown; date?: unknown };

function parse(input: Input): { tableIds: string[]; date: string } | null {
  const ids = tableIdsSchema.safeParse(input?.tableIds);
  if (!ids.success || typeof input?.date !== "string") return null;
  return { tableIds: ids.data, date: input.date };
}

const bookings = (n: number) => plural(n, ["бронювання", "бронювання", "бронювань"]);

/**
 * The panel's Видалити (docs/adr/0003). Admins: every booking on the selected
 * tables that day. Members: their own pending/approved bookings there that
 * haven't started. Best-effort: deletes what's still allowed.
 */
export async function deleteOnTablesAction(input: Input): Promise<PanelResult> {
  let member;
  try {
    member = await requireMember();
  } catch (e) {
    if (e instanceof AuthError) return { ok: false, error: e.message };
    throw e;
  }
  const p = parse(input);
  if (!p) return { ok: false, error: "Оберіть хоча б один стіл." };
  const actor = { id: member.id, isAdmin: isAdmin(member.role) };
  const n = await deleteOnTables({ ...p, actor, now: new Date(), timeZone: getConfig().clubTimeZone });
  if (n === 0)
    return {
      ok: false,
      error: actor.isAdmin
        ? "На обраних столах цього дня немає бронювань."
        : "На обраних столах немає ваших бронювань, які ще можна видалити.",
    };
  revalidatePath("/", "layout");
  return { ok: true, message: `Видалено ${bookings(n)}.` };
}

/** The panel's Підтвердити (admins): every pending, not expired booking on the selected tables that day. */
export async function approveOnTablesAction(input: Input): Promise<PanelResult> {
  try {
    await requireAdmin();
  } catch (e) {
    if (e instanceof AuthError) return { ok: false, error: e.message };
    throw e;
  }
  const p = parse(input);
  if (!p) return { ok: false, error: "Оберіть хоча б один стіл." };
  const n = await approveOnTables({ ...p, now: new Date(), timeZone: getConfig().clubTimeZone });
  if (n === 0) return { ok: false, error: "На обраних столах немає бронювань, які чекають на підтвердження." };
  revalidatePath("/", "layout");
  return { ok: true, message: `Підтверджено ${bookings(n)}.` };
}

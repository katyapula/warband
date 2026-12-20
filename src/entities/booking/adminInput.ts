// What the admin Add / Edit modal sends, parsed on the server. Times are
// checked by ./rules; this only shapes and bounds the fields.
import { z } from "zod";
import { WALK_IN_CONTACT_MAX, WALK_IN_NAME_MAX } from "./booker";
import { BOOKING_NOTE_MAX } from "./rules";

export const ADMIN_COMMENT_MAX = 1000;

/** Trimmed text, empty → null, at most `max` characters. */
const optionalText = (max: number, what: string) =>
  z
    .string()
    .trim()
    .max(max, `${what}: щонайбільше ${max} символів.`)
    .nullish()
    .transform((v) => v || null);

const walkInName = z
  .string()
  .trim()
  .min(1, "Введіть ім’я гостя.")
  .max(WALK_IN_NAME_MAX, `Ім’я: щонайбільше ${WALK_IN_NAME_MAX} символів.`);
const walkInContact = optionalText(WALK_IN_CONTACT_MAX, "Контакт");

export const adminCommentSchema = optionalText(ADMIN_COMMENT_MAX, "Коментар адміністратора");

/** Date, times, note and comment: what every booking form sends. */
const daySlot = {
  date: z.string(),
  startTime: z.string(),
  endTime: z.string(),
  note: optionalText(BOOKING_NOTE_MAX, "Нотатка"),
  adminComment: adminCommentSchema,
};
const slot = { tableId: z.string().min(1, "Оберіть стіл."), ...daySlot };

/** The selected tables (docs/adr/0003): at least one, duplicates dropped. */
export const tableIdsSchema = z
  .array(z.string().min(1))
  .min(1, "Оберіть хоча б один стіл.")
  .max(100)
  .transform((ids) => [...new Set(ids)]);

export const adminCreateSchema = z.object({
  ...daySlot,
  tableIds: tableIdsSchema,
  booker: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("member"), id: z.string().min(1) }),
    z.object({ kind: z.literal("walkIn"), name: walkInName, contact: walkInContact }),
  ]),
});
export type AdminCreateInput = z.infer<typeof adminCreateSchema>;

export const adminEditSchema = z.object({
  ...slot,
  id: z.string().min(1),
  /** Only for walk-in bookings; the member of a booking can't change. */
  walkIn: z.object({ name: walkInName, contact: walkInContact }).nullish(),
});
export type AdminEditInput = z.infer<typeof adminEditSchema>;

/** The edit modal's Зберегти: every booking of the table, and those marked for deletion. */
export const adminSaveSchema = z.object({
  edits: z.array(adminEditSchema).max(100),
  deletes: z.array(z.string().min(1)).max(100),
});
export type AdminSaveInput = z.infer<typeof adminSaveSchema>;

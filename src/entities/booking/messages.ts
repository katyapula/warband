// Messages for refused booking writes. Pure.
import { bookingErrorMessage, type BookingConfig, type BookingError } from "./rules";

export type WriteErrorCode = BookingError | "NOT_FOUND" | "NOT_ALLOWED" | "MEMBER_NOT_FOUND";

export function writeErrorMessage(error: WriteErrorCode, config: BookingConfig): string {
  switch (error) {
    case "NOT_FOUND":
      return "Цього бронювання вже немає. Оновіть сторінку.";
    case "NOT_ALLOWED":
      return "Це бронювання вже не можна так змінити. Оновіть сторінку.";
    case "MEMBER_NOT_FOUND":
      return "Цього учасника вже немає.";
    default:
      return bookingErrorMessage(error, config);
  }
}

/**
 * Messages for a request on several tables (docs/adr/0003). An error every
 * table has is said once; one only some tables have is prefixed with the
 * table's name ("Стіл 3: …"). One table: no names at all.
 */
export function tableErrorMessages(
  results: { table: string; errors: WriteErrorCode[] }[],
  config: BookingConfig,
): string[] {
  const shared = new Set(results[0]?.errors.filter((e) => results.every((r) => r.errors.includes(e))) ?? []);
  const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
  return [
    ...[...shared].map((e) => writeErrorMessage(e, config)),
    ...results.flatMap((r) =>
      r.errors.filter((e) => !shared.has(e)).map((e) => `${r.table}: ${lowerFirst(writeErrorMessage(e, config))}`),
    ),
  ];
}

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

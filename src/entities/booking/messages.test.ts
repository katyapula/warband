import { describe, expect, it } from "vitest";
import { tableErrorMessages } from "./messages";

const config = { timeZone: "Europe/Kyiv", bookingWindowDays: 30, slotStepMinutes: 30, minBookingMinutes: 60 };

describe("tableErrorMessages", () => {
  it("names the table for an error only some tables have", () => {
    const messages = tableErrorMessages(
      [
        { table: "Стіл 1", errors: [] },
        { table: "Стіл 3", errors: ["OVERLAP"] },
      ],
      config,
    );
    expect(messages).toEqual(["Стіл 3: цей стіл уже заброньовано на частину цього часу."]);
  });

  it("says an error every table has once, without a table name", () => {
    const messages = tableErrorMessages(
      [
        { table: "Стіл 1", errors: ["IN_PAST"] },
        { table: "Стіл 2", errors: ["IN_PAST", "OVERLAP"] },
      ],
      config,
    );
    expect(messages).toEqual(["Час початку вже минув.", "Стіл 2: цей стіл уже заброньовано на частину цього часу."]);
  });

  it("leaves out the table name when only one table was asked for", () => {
    expect(tableErrorMessages([{ table: "Стіл 1", errors: ["OVERLAP"] }], config)).toEqual([
      "Цей стіл уже заброньовано на частину цього часу.",
    ]);
  });
});

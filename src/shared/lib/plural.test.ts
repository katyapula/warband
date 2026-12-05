import { describe, expect, it } from "vitest";
import { count, plural } from "./plural";

const TABLE: [string, string, string] = ["стіл", "столи", "столів"];

describe("plural", () => {
  it("picks one, few and many like Ukrainian does", () => {
    expect([1, 21, 101].map((n) => plural(n, TABLE))).toEqual(["стіл", "стіл", "стіл"]);
    expect([2, 3, 4, 22, 34].map((n) => plural(n, TABLE))).toEqual(Array(5).fill("столи"));
    expect([0, 5, 11, 12, 14, 25, 111].map((n) => plural(n, TABLE))).toEqual(Array(7).fill("столів"));
  });

  it("writes the number with its form", () => {
    expect(count(5, TABLE)).toBe("5 столів");
  });
});

import { describe, expect, it } from "vitest";
import {
  DUE_DATE_INVALID,
  TITLE_REQUIRED,
  TITLE_TOO_LONG,
} from "@/lib/tasks/messages";
import { isCalendarDate, validateTaskInput } from "@/lib/tasks/validate";

describe("validateTaskInput", () => {
  it("rejects a whitespace-only title", () => {
    expect(validateTaskInput({ title: "   " })).toEqual({
      title: TITLE_REQUIRED,
    });
  });

  it("rejects a missing title", () => {
    expect(validateTaskInput({})).toEqual({ title: TITLE_REQUIRED });
  });

  it("accepts 200 and rejects 201 chars after trimming", () => {
    const pad = (n: number) => `  ${"a".repeat(n)}  `;
    expect(validateTaskInput({ title: pad(200) })).toEqual({});
    expect(validateTaskInput({ title: pad(201) })).toEqual({
      title: TITLE_TOO_LONG,
    });
  });

  it.each(["2027-02-30", "15.01.2027", "2027-01-15T10:00"])(
    "rejects due date %s",
    (due_date) => {
      expect(validateTaskInput({ title: "x", due_date })).toEqual({
        due_date: DUE_DATE_INVALID,
      });
    },
  );

  it("accepts empty or missing due date", () => {
    expect(validateTaskInput({ title: "x", due_date: "" })).toEqual({});
    expect(validateTaskInput({ title: "x" })).toEqual({});
  });
});

describe("isCalendarDate", () => {
  it("handles leap years", () => {
    expect(isCalendarDate("2024-02-29")).toBe(true);
    expect(isCalendarDate("2023-02-29")).toBe(false);
    expect(isCalendarDate("2020-01-01")).toBe(true);
    expect(isCalendarDate("0000-01-01")).toBe(false);
  });
});

import {
  DUE_DATE_INVALID,
  TITLE_MAX,
  TITLE_REQUIRED,
  TITLE_TOO_LONG,
} from "./messages";
import type { FieldErrors } from "./types";

export function isCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= days[month - 1];
}

export function validateTaskInput(body: {
  title?: unknown;
  due_date?: unknown;
}): FieldErrors {
  const errors: FieldErrors = {};

  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (title.length === 0) errors.title = TITLE_REQUIRED;
  else if (title.length > TITLE_MAX) errors.title = TITLE_TOO_LONG;

  const due = body.due_date;
  if (due !== undefined && due !== null) {
    if (typeof due !== "string") errors.due_date = DUE_DATE_INVALID;
    else if (due.trim() !== "" && !isCalendarDate(due.trim()))
      errors.due_date = DUE_DATE_INVALID;
  }

  return errors;
}

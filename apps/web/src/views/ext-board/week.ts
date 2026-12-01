import { addDays, isSameMonth, startOfWeek } from "date-fns";

export type CalendarRange = "month" | "week";
type WeekStart = 0 | 1 | 6;

export const parseCalendarRange = (value: unknown): CalendarRange =>
  value === "week" ? "week" : "month";

export function weekDates(anchor: Date, weekStartsOn: WeekStart): Date[] {
  const start = startOfWeek(anchor, { weekStartsOn });
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

// Start of the week to show when switching from a month to Week.
export function weekToShow(
  month: Date,
  today: Date,
  weekStartsOn: WeekStart,
): Date {
  return startOfWeek(isSameMonth(month, today) ? today : month, {
    weekStartsOn,
  });
}

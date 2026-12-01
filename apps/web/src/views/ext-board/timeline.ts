import {
  addDays,
  addMonths,
  differenceInCalendarDays,
  max as maxDate,
  min as minDate,
  startOfDay,
} from "date-fns";

export type TimelineZoom = "week" | "month";

export const DAY_WIDTH: Record<TimelineZoom, number> = { week: 40, month: 16 };

export const parseZoom = (value: unknown): TimelineZoom =>
  value === "week" ? "week" : "month";

export interface CardDates {
  start: Date | null;
  due: Date | null;
}

export interface Bar {
  first: Date;
  last: Date;
  // Start after due: drawn as one day on the due day.
  inverted: boolean;
}

export function cardBar({ start, due }: CardDates): Bar | null {
  const only = start ?? due;
  if (!only) return null;
  if (start && due) {
    const first = startOfDay(start);
    const last = startOfDay(due);
    if (first > last) return { first: last, last, inverted: true };
    return { first, last, inverted: false };
  }
  const day = startOfDay(only);
  return { first: day, last: day, inverted: false };
}

export interface TimelineRange {
  start: Date;
  days: number;
}

const MIN_SPAN_DAYS = 28;
const MAX_SPAN_MONTHS = 12;
const PADDING_DAYS = 7;

export function timelineRange(bars: Bar[], today: Date): TimelineRange {
  const day = startOfDay(today);
  const earliest = addMonths(day, -MAX_SPAN_MONTHS);
  const latest = addMonths(day, MAX_SPAN_MONTHS);
  let first = addDays(day, -MIN_SPAN_DAYS);
  let last = addDays(day, MIN_SPAN_DAYS);
  for (const bar of bars) {
    first = minDate([first, maxDate([bar.first, earliest])]);
    last = maxDate([last, minDate([bar.last, latest])]);
  }
  const start = addDays(first, -PADDING_DAYS);
  const end = addDays(last, PADDING_DAYS);
  return { start, days: differenceInCalendarDays(end, start) + 1 };
}

export interface Placement {
  offset: number;
  length: number;
  clippedStart: boolean;
  clippedEnd: boolean;
}

// Day offsets within the range; a bar wholly outside keeps one day at the edge it left by.
export function placeBar(bar: Bar, range: TimelineRange): Placement {
  const from = differenceInCalendarDays(bar.first, range.start);
  const to = differenceInCalendarDays(bar.last, range.start);
  const clippedStart = from < 0;
  const clippedEnd = to > range.days - 1;
  const offset = Math.min(Math.max(from, 0), range.days - 1);
  const end = Math.max(Math.min(to, range.days - 1), offset);
  return { offset, length: end - offset + 1, clippedStart, clippedEnd };
}

export const dayIndex = (date: Date, range: TimelineRange) =>
  differenceInCalendarDays(date, range.start);

export type DragMode = "move" | "start" | "end";

// Calendar-day arithmetic, so a DST change never lands a date on the wrong day.
export function dragDates(
  dates: CardDates,
  mode: DragMode,
  deltaDays: number,
): CardDates {
  const bar = cardBar(dates);
  if (!bar || deltaDays === 0) return dates;

  if (mode === "move")
    return {
      start: dates.start && startOfDay(addDays(dates.start, deltaDays)),
      due: dates.due && addDays(dates.due, deltaDays),
    };

  if (mode === "start") {
    let first = addDays(bar.first, deltaDays);
    if (dates.due) first = minDate([first, startOfDay(dates.due)]);
    return { ...dates, start: first };
  }

  const lastDay = maxDate([
    addDays(bar.last, deltaDays),
    dates.start ? startOfDay(dates.start) : bar.first,
  ]);
  if (!dates.due) return { ...dates, due: lastDay };
  const shift = differenceInCalendarDays(lastDay, startOfDay(dates.due));
  return { ...dates, due: addDays(dates.due, shift) };
}

export interface DateWrite {
  field: "start" | "due";
  value: Date | null;
  previous: Date | null;
}

const same = (a: Date | null, b: Date | null) =>
  (a?.getTime() ?? null) === (b?.getTime() ?? null);

// Due first when moving later, start first when moving earlier, so start never passes due mid-move.
export function planWrites(before: CardDates, after: CardDates): DateWrite[] {
  const start: DateWrite = {
    field: "start",
    value: after.start,
    previous: before.start,
  };
  const due: DateWrite = {
    field: "due",
    value: after.due,
    previous: before.due,
  };
  const writes = [
    ...(same(before.start, after.start) ? [] : [start]),
    ...(same(before.due, after.due) ? [] : [due]),
  ];
  if (writes.length < 2) return writes;
  const anchorBefore = before.start ?? before.due;
  const anchorAfter = after.start ?? after.due;
  const later = !!anchorBefore && !!anchorAfter && anchorAfter > anchorBefore;
  return later ? [due, start] : [start, due];
}

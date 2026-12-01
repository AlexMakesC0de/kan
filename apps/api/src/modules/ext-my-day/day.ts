import { BadRequestException } from "@nestjs/common";

const DAY_MS = 24 * 60 * 60 * 1000;

const parseDay = (day: string) => {
  const [y, m, d] = day.split("-").map(Number);
  const time = Date.UTC(y ?? 0, (m ?? 0) - 1, d ?? 0);
  return new Date(time).toISOString().slice(0, 10) === day ? time : null;
};

// Every time zone is within one day of UTC, so anything further is nobody's today.
export function assertDayInWindow(day: string, now: Date) {
  const time = parseDay(day);
  const today = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  if (time === null || Math.abs(time - today) > DAY_MS)
    throw new BadRequestException("day must be your local date");
}

export function shiftDay(day: string, days: number) {
  const time = parseDay(day);
  if (time === null) throw new BadRequestException("Invalid day");
  return new Date(time + days * DAY_MS).toISOString().slice(0, 10);
}

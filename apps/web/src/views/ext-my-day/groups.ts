import { addDays, endOfWeek, format, startOfDay } from "date-fns";

interface Dated {
  publicId: string;
  dueDate: string | null;
}

export const localDay = (now: Date) => format(now, "yyyy-MM-dd");

export function groupAssigned<C extends Dated>(
  cards: C[],
  now: Date,
  weekStartsOn: 0 | 1 | 6,
) {
  const today = startOfDay(now).getTime();
  const tomorrow = addDays(startOfDay(now), 1).getTime();
  const weekEnd = endOfWeek(now, { weekStartsOn }).getTime();

  const groups = {
    overdue: [] as C[],
    today: [] as C[],
    thisWeek: [] as C[],
    later: [] as C[],
    noDate: [] as C[],
  };
  for (const card of cards) {
    if (!card.dueDate) {
      groups.noDate.push(card);
      continue;
    }
    const due = new Date(card.dueDate).getTime();
    if (due < today) groups.overdue.push(card);
    else if (due < tomorrow) groups.today.push(card);
    else if (due <= weekEnd) groups.thisWeek.push(card);
    else groups.later.push(card);
  }
  return groups;
}

export function suggestions<C extends Dated>(
  cards: C[],
  pinned: Set<string>,
  now: Date,
) {
  const tomorrow = addDays(startOfDay(now), 1).getTime();
  return cards.filter(
    (card) =>
      !pinned.has(card.publicId) &&
      !!card.dueDate &&
      new Date(card.dueDate).getTime() < tomorrow,
  );
}

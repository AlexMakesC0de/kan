import { startOfDay } from "date-fns";

import type { ListStatus, Priority } from "@kan/shared/ext";
import {
  LIST_STATUSES,
  PRIORITIES,
  resolveListStatus,
  resolvePriority,
} from "@kan/shared/ext";

export const GRID_SORT_KEYS = [
  "title",
  "list",
  "status",
  "priority",
  "due",
] as const;
export type GridSortKey = (typeof GRID_SORT_KEYS)[number];
export type SortDir = "asc" | "desc";

interface GridCardBase {
  publicId: string;
  title: string;
  dueDate: string | null;
  labels: { name: string }[];
}

interface GridListBase<C extends GridCardBase> {
  publicId: string;
  name: string;
  cards: C[];
}

export interface GridRow<C extends GridCardBase> {
  card: C;
  listPublicId: string;
  listName: string;
  listOrder: number;
  boardOrder: number;
  status: ListStatus;
  priority: Priority;
  due: Date | null;
  overdue: boolean;
}

export function buildGridRows<C extends GridCardBase>(
  lists: GridListBase<C>[],
  storedStatuses: Record<string, ListStatus | undefined>,
  now: Date,
): GridRow<C>[] {
  const today = startOfDay(now).getTime();
  let boardOrder = 0;
  return lists.flatMap((list, listOrder) => {
    const { status } = resolveListStatus(
      list.name,
      storedStatuses[list.publicId],
    );
    return list.cards.map((card) => {
      const due = card.dueDate ? new Date(card.dueDate) : null;
      return {
        card,
        listPublicId: list.publicId,
        listName: list.name,
        listOrder,
        boardOrder: boardOrder++,
        status,
        priority: resolvePriority(card.labels.map((label) => label.name)),
        due,
        overdue: !!due && status !== "done" && due.getTime() < today,
      };
    });
  });
}

type Comparable<C extends GridCardBase> = (row: GridRow<C>) => number | string;

function keyFor<C extends GridCardBase>(sort: GridSortKey): Comparable<C> {
  switch (sort) {
    case "title":
      return (row) => row.card.title.toLowerCase();
    case "list":
      return (row) => row.listOrder;
    case "status":
      return (row) => LIST_STATUSES.indexOf(row.status);
    case "priority":
      return (row) => PRIORITIES.indexOf(row.priority);
    case "due":
      return (row) => row.due?.getTime() ?? 0;
  }
}

export function sortGridRows<C extends GridCardBase>(
  rows: GridRow<C>[],
  sort: GridSortKey | null,
  dir: SortDir,
): GridRow<C>[] {
  if (!sort) return [...rows];
  const key = keyFor<C>(sort);
  const sign = dir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    // Undated cards stay last whichever way due dates are sorted.
    if (sort === "due" && !a.due !== !b.due) return a.due ? -1 : 1;
    const ka = key(a);
    const kb = key(b);
    if (ka < kb) return -sign;
    if (ka > kb) return sign;
    return a.boardOrder - b.boardOrder;
  });
}

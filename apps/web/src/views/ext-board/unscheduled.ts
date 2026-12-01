import type { CollisionDetection } from "@dnd-kit/core";
import { pointerWithin, rectIntersection } from "@dnd-kit/core";

import type { ListStatus } from "@kan/shared/ext";
import { resolveListStatus } from "@kan/shared/ext";

export const UNSCHEDULED_DROP_ID = "unscheduled";

export interface PendingDueDate {
  cardPublicId: string;
  dueDate: Date | null;
}

export function unscheduledCards<
  C extends { publicId: string; dueDate: string | null },
>(
  lists: { publicId: string; name: string; cards: C[] }[],
  storedStatuses: Record<string, ListStatus | undefined>,
  pending: PendingDueDate | null,
): C[] {
  return lists.flatMap((list) => {
    const { status } = resolveListStatus(
      list.name,
      storedStatuses[list.publicId],
    );
    if (status === "done") return [];
    return list.cards.filter((card) =>
      pending?.cardPublicId === card.publicId
        ? !pending.dueDate
        : !card.dueDate,
    );
  });
}

// Returns the new due date for a drop, or null when the drop changes nothing.
export function calendarDropDueDate(
  sourceDayKey: string | null,
  overId: string,
  days: { key: string; date: Date }[],
): { dueDate: Date | null } | null {
  if (overId === UNSCHEDULED_DROP_ID)
    return sourceDayKey ? { dueDate: null } : null;
  if (sourceDayKey === overId) return null;
  const target = days.find((day) => day.key === overId);
  return target ? { dueDate: target.date } : null;
}

// Wide panel cards overlap the wrong day, so the pointer decides when it can.
export const pointerFirstCollision: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  return hits.length > 0 ? hits : rectIntersection(args);
};

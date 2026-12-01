export const LIST_STATUSES = ["todo", "in_progress", "done"] as const;
export type ListStatus = (typeof LIST_STATUSES)[number];

export const PRIORITIES = [
  "highest",
  "high",
  "medium",
  "low",
  "lowest",
  "none",
] as const;
export type Priority = (typeof PRIORITIES)[number];

const DONE_NAMES = new Set([
  "done",
  "closed",
  "resolved",
  "complete",
  "completed",
  "shipped",
  "rejected",
  "cancelled",
  "canceled",
  "won't do",
]);
const IN_PROGRESS_NAMES = new Set([
  "in progress",
  "doing",
  "review",
  "in review",
  "under review",
  "code review",
  "testing",
  "qa",
  "blocked",
]);

const normalise = (value: string) =>
  value.trim().toLowerCase().replace(/\s+/g, " ");

export function defaultListStatus(listName: string): ListStatus {
  const name = normalise(listName);
  if (DONE_NAMES.has(name)) return "done";
  if (IN_PROGRESS_NAMES.has(name)) return "in_progress";
  return "todo";
}

export function resolveListStatus(
  listName: string,
  stored: ListStatus | null | undefined,
): { status: ListStatus; isDefault: boolean } {
  if (stored) return { status: stored, isDefault: false };
  return { status: defaultListStatus(listName), isDefault: true };
}

// Highest label wins when a card carries several priority labels.
export function resolvePriority(labelNames: readonly string[]): Priority {
  let best: Priority = "none";
  for (const label of labelNames) {
    const name = normalise(label);
    const rank = PRIORITIES.indexOf(name as Priority);
    if (rank === -1 || name === "none") continue;
    if (best === "none" || rank < PRIORITIES.indexOf(best)) {
      best = name as Priority;
    }
  }
  return best;
}

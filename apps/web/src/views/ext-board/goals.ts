import { format } from "date-fns";

export const GOAL_STATUSES = [
  "not_started",
  "on_track",
  "at_risk",
  "behind",
  "done",
  "cancelled",
] as const;

export type GoalStatus = (typeof GOAL_STATUSES)[number];

export const GOAL_STATUS_CLASSES: Record<GoalStatus, string> = {
  not_started:
    "bg-light-200 text-light-1000 dark:bg-dark-200 dark:text-dark-1000",
  on_track:
    "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300",
  at_risk:
    "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  behind: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300",
  done: "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300",
  cancelled:
    "bg-light-200 text-light-900 line-through dark:bg-dark-200 dark:text-dark-900",
};

// End dates are calendar days, so compare against the local day, not a timestamp.
export const isGoalOverdue = (
  endDate: string | null,
  status: GoalStatus,
  now: Date,
) =>
  !!endDate &&
  status !== "done" &&
  status !== "cancelled" &&
  endDate < format(now, "yyyy-MM-dd");

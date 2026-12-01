import Link from "next/link";
import { t } from "@lingui/core/macro";

import type { Priority } from "../shared";
import {
  Panel,
  PanelState,
  PRIORITY_COLOURS,
  PRIORITY_ORDER,
  priorityLabel,
  workHref,
} from "../shared";

export function PriorityBars({
  priority,
  isLoading,
  isError,
  boardPublicId,
}: {
  priority: Record<Priority, number> | undefined;
  isLoading: boolean;
  isError: boolean;
  boardPublicId: string | undefined;
}) {
  const max = priority
    ? Math.max(1, ...PRIORITY_ORDER.map((p) => priority[p]))
    : 1;
  const total = priority
    ? PRIORITY_ORDER.reduce((n, p) => n + priority[p], 0)
    : 0;

  let content;
  if (isLoading) content = <PanelState state="loading" />;
  else if (isError || !priority) content = <PanelState state="error" />;
  else if (total === 0)
    content = <PanelState state="empty" emptyText={t`No open cards.`} />;
  else
    content = (
      <ul className="space-y-3">
        {PRIORITY_ORDER.map((p) => (
          <li key={p}>
            <Link
              href={workHref(boardPublicId, { priority: p })}
              className="group grid grid-cols-[6.5rem_1fr_2.5rem] items-center gap-3 text-sm"
            >
              <span className="truncate text-neutral-900 group-hover:underline dark:text-dark-1000">
                {priorityLabel(p)}
              </span>
              <span className="h-4 rounded bg-light-200 dark:bg-dark-200">
                <span
                  className="block h-4 rounded"
                  style={{
                    width: `${(priority[p] / max) * 100}%`,
                    backgroundColor: PRIORITY_COLOURS[p],
                  }}
                />
              </span>
              <span className="text-right text-light-900 tabular-nums dark:text-dark-900">
                {priority[p]}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    );

  return (
    <Panel
      title={t`Priority breakdown`}
      description={t`Open cards by priority label (Highest, High, Medium, Low, Lowest).`}
    >
      {content}
    </Panel>
  );
}

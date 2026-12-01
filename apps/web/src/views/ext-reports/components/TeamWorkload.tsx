import Link from "next/link";
import { t } from "@lingui/core/macro";
import { HiOutlineUser } from "react-icons/hi2";

import Avatar from "~/components/Avatar";
import { getAvatarUrl } from "~/utils/helpers";
import { Panel, PanelState, workHref } from "../shared";

interface WorkloadRow {
  member: {
    publicId: string;
    name: string | null;
    image: string | null;
  } | null;
  open: number;
  overdue: number;
}

export function TeamWorkload({
  workload,
  isLoading,
  isError,
  boardPublicId,
}: {
  workload: WorkloadRow[] | undefined;
  isLoading: boolean;
  isError: boolean;
  boardPublicId: string | undefined;
}) {
  const totalOpen = workload?.reduce((n, row) => n + row.open, 0) ?? 0;

  let content;
  if (isLoading) content = <PanelState state="loading" />;
  else if (isError || !workload) content = <PanelState state="error" />;
  else if (workload.length === 0)
    content = <PanelState state="empty" emptyText={t`No open cards.`} />;
  else
    content = (
      <ul className="max-h-80 space-y-3 overflow-y-auto pr-1">
        {workload.map((row) => {
          const name = row.member
            ? (row.member.name ?? t`Unnamed member`)
            : t`Unassigned`;
          const share = totalOpen
            ? Math.round((row.open / totalOpen) * 100)
            : 0;
          return (
            <li key={row.member?.publicId ?? "unassigned"}>
              <Link
                href={workHref(boardPublicId, {
                  assignee: row.member?.publicId ?? "unassigned",
                })}
                className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5 text-sm"
              >
                <span className="flex min-w-0 items-center gap-2">
                  {row.member ? (
                    <Avatar
                      size="sm"
                      name={name}
                      email=""
                      imageUrl={
                        row.member.image
                          ? getAvatarUrl(row.member.image)
                          : undefined
                      }
                    />
                  ) : (
                    <HiOutlineUser className="h-6 w-6 shrink-0 rounded-full bg-light-200 p-1 text-light-900 dark:bg-dark-200 dark:text-dark-900" />
                  )}
                  <span className="truncate text-neutral-900 group-hover:underline dark:text-dark-1000">
                    {name}
                  </span>
                </span>
                <span className="text-right text-xs text-light-900 tabular-nums dark:text-dark-900">
                  {t`${row.open} open`}
                  {row.overdue > 0 && (
                    <span className="ml-1 text-red-600 dark:text-red-400">
                      {t`(${row.overdue} late)`}
                    </span>
                  )}
                </span>
                <span className="col-span-2 h-2 rounded bg-light-200 dark:bg-dark-200">
                  <span
                    className="block h-2 rounded bg-neutral-500 dark:bg-dark-700"
                    style={{ width: `${share}%` }}
                  />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    );

  return (
    <Panel
      title={t`Team workload`}
      description={t`Open cards per person across the selected boards.`}
    >
      {content}
    </Panel>
  );
}

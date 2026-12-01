import Link from "next/link";
import { t } from "@lingui/core/macro";
import {
  HiOutlineCalendarDays,
  HiOutlineCheckCircle,
  HiOutlineExclamationTriangle,
  HiOutlinePlusCircle,
} from "react-icons/hi2";

import { workHref } from "../shared";

interface Tiles {
  overdue: number;
  dueSoon: number;
  completed: number;
  created: number;
}

export function SummaryTiles({
  tiles,
  isLoading,
  boardPublicId,
}: {
  tiles: Tiles | undefined;
  isLoading: boolean;
  boardPublicId: string | undefined;
}) {
  const items = [
    {
      key: "overdue",
      value: tiles?.overdue,
      title: t`overdue`,
      hint: t`open cards past their due date`,
      icon: HiOutlineExclamationTriangle,
      tone: "text-red-600 dark:text-red-400",
      href: workHref(boardPublicId, { due: "overdue" }),
    },
    {
      key: "dueSoon",
      value: tiles?.dueSoon,
      title: t`due soon`,
      hint: t`in the next 7 days`,
      icon: HiOutlineCalendarDays,
      tone: "text-orange-500",
      href: workHref(boardPublicId, { due: "week" }),
    },
    {
      key: "completed",
      value: tiles?.completed,
      title: t`completed`,
      hint: t`in the last 7 days`,
      icon: HiOutlineCheckCircle,
      tone: "text-green-600 dark:text-green-400",
      href: workHref(boardPublicId, { status: "done" }),
    },
    {
      key: "created",
      value: tiles?.created,
      title: t`created`,
      hint: t`in the last 7 days`,
      icon: HiOutlinePlusCircle,
      tone: "text-blue-600 dark:text-blue-400",
      href: undefined,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
      {items.map((item) => {
        const body = (
          <div className="flex h-full items-center gap-3 rounded-lg border border-light-300 bg-light-50 p-4 dark:border-dark-300 dark:bg-dark-50">
            <item.icon className={`h-7 w-7 shrink-0 ${item.tone}`} />
            <div className="min-w-0">
              {isLoading ? (
                <div className="h-5 w-16 animate-pulse rounded bg-light-200 dark:bg-dark-200" />
              ) : (
                <p className="text-base font-semibold text-neutral-900 dark:text-dark-1000">
                  {item.value ?? "-"} {item.title}
                </p>
              )}
              <p className="truncate text-xs text-light-900 dark:text-dark-900">
                {item.hint}
              </p>
            </div>
          </div>
        );
        return item.href ? (
          <Link
            key={item.key}
            href={item.href}
            className="rounded-lg transition-opacity hover:opacity-80"
          >
            {body}
          </Link>
        ) : (
          <div key={item.key}>{body}</div>
        );
      })}
    </div>
  );
}

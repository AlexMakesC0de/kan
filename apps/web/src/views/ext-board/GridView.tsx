import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { t } from "@lingui/core/macro";
import { format } from "date-fns";
import { useMemo } from "react";
import { HiChevronDown, HiChevronUp } from "react-icons/hi2";
import { twMerge } from "tailwind-merge";

import type { ListStatus } from "@kan/shared/ext";

import type { GridSortKey, SortDir } from "./gridRows";
import Avatar from "~/components/Avatar";
import Badge from "~/components/Badge";
import LabelIcon from "~/components/LabelIcon";
import { useLocalisation } from "~/hooks/useLocalisation";
import { getAvatarUrl } from "~/utils/helpers";
import {
  PRIORITY_COLOURS,
  priorityLabel,
  queryString,
  STATUS_COLOURS,
  statusLabel,
} from "~/views/ext-reports/shared";
import { buildGridRows, GRID_SORT_KEYS, sortGridRows } from "./gridRows";

interface GridCard {
  publicId: string;
  title: string;
  cardNumber: number | null;
  dueDate: string | null;
  labels: { name: string; colourCode: string | null }[];
  members: {
    publicId: string;
    email: string;
    user: { name: string | null; email: string; image: string | null } | null;
  }[];
}

interface GridList {
  publicId: string;
  name: string;
  cards: GridCard[];
}

const parseSort = (value: string | string[] | undefined) =>
  GRID_SORT_KEYS.find((key) => key === queryString(value)) ?? null;

export function GridView({
  lists,
  totalCards,
  isLoading,
  storedStatuses,
  cardPrefix,
  getCardHref,
}: {
  lists: GridList[];
  totalCards: number;
  isLoading: boolean;
  storedStatuses: Record<string, ListStatus | undefined>;
  cardPrefix: string | null;
  getCardHref: (cardPublicId: string) => string;
}) {
  const router = useRouter();
  const { dateLocale } = useLocalisation();
  const sort = parseSort(router.query.sort);
  const dir: SortDir = router.query.dir === "desc" ? "desc" : "asc";

  const rows = useMemo(
    () =>
      sortGridRows(buildGridRows(lists, storedStatuses, new Date()), sort, dir),
    [lists, storedStatuses, sort, dir],
  );

  const setSort = (key: GridSortKey) => {
    const query = { ...router.query };
    if (sort === key && dir === "asc") {
      query.sort = key;
      query.dir = "desc";
    } else if (sort === key) {
      delete query.sort;
      delete query.dir;
    } else {
      query.sort = key;
      delete query.dir;
    }
    void router.replace({ pathname: router.pathname, query }, undefined, {
      shallow: true,
    });
  };

  const header = (key: GridSortKey | null, label: string, className = "") => (
    <th
      scope="col"
      className={twMerge(
        "px-3 py-2 text-left text-xs font-medium whitespace-nowrap text-light-900 dark:text-dark-900",
        className,
      )}
      aria-sort={
        key && sort === key
          ? dir === "asc"
            ? "ascending"
            : "descending"
          : undefined
      }
    >
      {key ? (
        <button
          type="button"
          onClick={() => setSort(key)}
          className="flex items-center gap-1 hover:text-light-1000 dark:hover:text-dark-1000"
        >
          {label}
          {sort === key &&
            (dir === "asc" ? (
              <HiChevronUp className="h-3 w-3" />
            ) : (
              <HiChevronDown className="h-3 w-3" />
            ))}
        </button>
      ) : (
        label
      )}
    </th>
  );

  let body: ReactNode;
  if (isLoading)
    body = [0, 1, 2, 3, 4].map((i) => (
      <tr key={i}>
        <td colSpan={7} className="px-3 py-2">
          <div className="h-5 animate-pulse rounded bg-light-200 dark:bg-dark-200" />
        </td>
      </tr>
    ));
  else if (rows.length === 0)
    body = (
      <tr>
        <td
          colSpan={7}
          className="px-3 py-10 text-center text-sm text-light-900 dark:text-dark-900"
        >
          {totalCards === 0 ? t`No cards yet.` : t`No cards match.`}
        </td>
      </tr>
    );
  else
    body = rows.map((row) => {
      const href = getCardHref(row.card.publicId);
      return (
        <tr
          key={row.card.publicId}
          data-card-id={row.card.publicId}
          onClick={(e) => {
            if ((e.target as HTMLElement).closest("a")) return;
            void router.push(href);
          }}
          className="group cursor-pointer border-t border-light-300 hover:bg-light-100 dark:border-dark-300 dark:hover:bg-dark-100"
        >
          <td className="sticky left-0 max-w-[22rem] bg-light-50 px-3 py-2 group-hover:bg-light-100 dark:bg-dark-50 dark:group-hover:bg-dark-100">
            <Link
              href={href}
              className="block truncate text-sm text-neutral-900 hover:underline dark:text-dark-1000"
            >
              {cardPrefix && row.card.cardNumber !== null && (
                <span className="mr-2 text-xs text-light-900 dark:text-dark-900">
                  {cardPrefix}-{row.card.cardNumber}
                </span>
              )}
              {row.card.title}
            </Link>
          </td>
          <td className="px-3 py-2 text-sm whitespace-nowrap text-light-1000 dark:text-dark-950">
            {row.listName}
          </td>
          <td className="px-3 py-2 text-sm whitespace-nowrap">
            <span className="flex items-center gap-1.5 text-light-1000 dark:text-dark-950">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: STATUS_COLOURS[row.status] }}
              />
              {statusLabel(row.status)}
            </span>
          </td>
          <td className="px-3 py-2 text-sm whitespace-nowrap">
            <span className="flex items-center gap-1.5 text-light-1000 dark:text-dark-950">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: PRIORITY_COLOURS[row.priority] }}
              />
              {priorityLabel(row.priority)}
            </span>
          </td>
          <td className="px-3 py-2">
            {row.card.members.length === 0 ? (
              <span className="text-xs text-light-900 dark:text-dark-900">
                {t`Unassigned`}
              </span>
            ) : (
              <div className="flex -space-x-1">
                {row.card.members.map((member) => (
                  <Avatar
                    key={member.publicId}
                    size="sm"
                    name={member.user?.name ?? ""}
                    email={member.user?.email ?? member.email}
                    imageUrl={
                      member.user?.image
                        ? getAvatarUrl(member.user.image)
                        : undefined
                    }
                  />
                ))}
              </div>
            )}
          </td>
          <td
            className={twMerge(
              "px-3 py-2 text-sm whitespace-nowrap",
              row.overdue
                ? "text-red-600 dark:text-red-400"
                : "text-light-1000 dark:text-dark-950",
            )}
          >
            {row.due
              ? format(row.due, "d MMM yyyy", { locale: dateLocale })
              : "-"}
          </td>
          <td className="px-3 py-2">
            <div className="flex flex-wrap gap-0.5">
              {row.card.labels.map((label) => (
                <Badge
                  key={label.name}
                  value={label.name}
                  iconLeft={<LabelIcon colourCode={label.colourCode} />}
                />
              ))}
            </div>
          </td>
        </tr>
      );
    });

  return (
    <div className="relative z-10 h-full overflow-auto px-5 pb-10 md:px-8">
      <div className="overflow-x-auto rounded-lg border border-light-300 bg-light-50 dark:border-dark-300 dark:bg-dark-50">
        <table className="w-full min-w-[56rem] border-collapse">
          <thead className="bg-light-100 dark:bg-dark-100">
            <tr>
              {header(
                "title",
                t`Card`,
                "sticky left-0 bg-light-100 dark:bg-dark-100",
              )}
              {header("list", t`List`)}
              {header("status", t`Status`)}
              {header("priority", t`Priority`)}
              {header(null, t`Assignees`)}
              {header("due", t`Due`)}
              {header(null, t`Labels`)}
            </tr>
          </thead>
          <tbody>{body}</tbody>
        </table>
      </div>
    </div>
  );
}

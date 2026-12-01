import Link from "next/link";
import { useRouter } from "next/router";
import { t } from "@lingui/core/macro";
import { format } from "date-fns";
import { twMerge } from "tailwind-merge";

import {
  useGetReportCards,
  useGetReportSummary,
} from "@kan/api-client/ext-hooks";

import Avatar from "~/components/Avatar";
import { PageHead } from "~/components/PageHead";
import { useWorkspace } from "~/providers/workspace";
import { getAvatarUrl } from "~/utils/helpers";
import {
  FilterSelect,
  PanelState,
  PRIORITY_COLOURS,
  PRIORITY_ORDER,
  priorityLabel,
  queryString,
  ReportsHeader,
  STATUS_COLOURS,
  STATUS_ORDER,
  statusLabel,
} from "./shared";

const pick = <T extends string>(
  value: string | undefined,
  allowed: readonly T[],
) =>
  value && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : undefined;

export default function ReportsWorkView() {
  const router = useRouter();
  const { workspace } = useWorkspace();
  const ready = router.isReady && workspace.publicId.length >= 12;

  const boardPublicId = queryString(router.query.boardPublicId);
  const assignee = queryString(router.query.assignee);
  const status = pick(queryString(router.query.status), STATUS_ORDER);
  const priority = pick(queryString(router.query.priority), PRIORITY_ORDER);
  const due = pick(queryString(router.query.due), [
    "overdue",
    "week",
    "none",
  ] as const);
  const sort =
    pick(queryString(router.query.sort), ["due", "priority"] as const) ?? "due";

  const setFilter = (key: string, value: string) => {
    const query = { ...router.query };
    if (value) query[key] = value;
    else delete query[key];
    void router.replace({ pathname: router.pathname, query }, undefined, {
      shallow: true,
    });
  };

  // The summary supplies the board and member lists for the filters.
  const summaryQuery = useGetReportSummary(
    workspace.publicId,
    { boardPublicId },
    { query: { enabled: ready, select: (res) => res.data } },
  );
  const summary =
    summaryQuery.data && "boards" in summaryQuery.data
      ? summaryQuery.data
      : undefined;

  const { data, isPending, isError } = useGetReportCards(
    workspace.publicId,
    { boardPublicId, assignee, status, priority, due, sort },
    { query: { enabled: ready, select: (res) => res.data } },
  );
  const result = data && "items" in data ? data : undefined;

  const memberOptions = (summary?.workload ?? [])
    .flatMap((row) => (row.member ? [row.member] : []))
    .map((m) => ({ value: m.publicId, label: m.name ?? t`Unnamed member` }));
  if (
    assignee &&
    !["me", "unassigned"].includes(assignee) &&
    !memberOptions.some((o) => o.value === assignee)
  )
    memberOptions.push({ value: assignee, label: t`Selected member` });

  let body;
  if (isPending || !ready) body = <PanelState state="loading" />;
  else if (isError || !result) body = <PanelState state="error" />;
  else if (result.items.length === 0)
    body = (
      <PanelState state="empty" emptyText={t`No cards match these filters.`} />
    );
  else
    body = (
      <div className="overflow-x-auto rounded-lg border border-light-300 dark:border-dark-300">
        <table className="min-w-full text-sm">
          <thead className="bg-light-100 text-left text-xs text-light-900 dark:bg-dark-100 dark:text-dark-900">
            <tr>
              <th className="px-3 py-2 font-medium">{t`Card`}</th>
              <th className="px-3 py-2 font-medium">{t`Board`}</th>
              <th className="px-3 py-2 font-medium">{t`Status`}</th>
              <th className="px-3 py-2 font-medium">{t`Priority`}</th>
              <th className="px-3 py-2 font-medium">{t`Assignees`}</th>
              <th className="px-3 py-2 font-medium">{t`Due`}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-light-200 dark:divide-dark-200">
            {result.items.map((card) => (
              <tr
                key={card.publicId}
                className="hover:bg-light-100 dark:hover:bg-dark-100"
              >
                <td className="max-w-xs px-3 py-2">
                  <Link
                    href={`/cards/${card.publicId}`}
                    className="block truncate font-medium text-neutral-900 hover:underline dark:text-dark-1000"
                  >
                    {card.title}
                  </Link>
                </td>
                <td className="px-3 py-2 text-light-900 dark:text-dark-900">
                  <span className="block max-w-[12rem] truncate">
                    {card.board.name}
                  </span>
                  <span className="block max-w-[12rem] truncate text-xs">
                    {card.listName}
                  </span>
                </td>
                <td className="px-3 py-2">
                  <Badge colour={STATUS_COLOURS[card.status]}>
                    {statusLabel(card.status)}
                  </Badge>
                </td>
                <td className="px-3 py-2">
                  <Badge colour={PRIORITY_COLOURS[card.priority]}>
                    {priorityLabel(card.priority)}
                  </Badge>
                </td>
                <td className="px-3 py-2">
                  {card.assignees.length === 0 ? (
                    <span className="text-light-900 dark:text-dark-900">{t`Unassigned`}</span>
                  ) : (
                    <div className="flex -space-x-1">
                      {card.assignees.map((person) => (
                        <span key={person.publicId} title={person.name ?? ""}>
                          <Avatar
                            size="xs"
                            name={person.name ?? ""}
                            email=""
                            imageUrl={
                              person.image
                                ? getAvatarUrl(person.image)
                                : undefined
                            }
                          />
                        </span>
                      ))}
                    </div>
                  )}
                </td>
                <td
                  className={twMerge(
                    "px-3 py-2 whitespace-nowrap tabular-nums",
                    card.overdue
                      ? "font-medium text-red-600 dark:text-red-400"
                      : "text-light-900 dark:text-dark-900",
                  )}
                >
                  {card.dueDate
                    ? format(new Date(card.dueDate), "d MMM yyyy")
                    : "-"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {result.truncated && (
          <p className="border-t border-light-300 px-3 py-2 text-xs text-light-900 dark:border-dark-300 dark:text-dark-900">
            {t`Showing ${result.items.length} of ${result.total}. Narrow the filters to see the rest.`}
          </p>
        )}
      </div>
    );

  return (
    <>
      <PageHead title={t`Team work | ${workspace.name}`} />
      <div className="m-auto h-full max-w-[1200px] p-6 px-5 md:px-12 md:py-10">
        <ReportsHeader boards={summary?.boards} boardPublicId={boardPublicId} />

        <div className="mb-4 flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-sm text-neutral-900 dark:text-dark-1000">
            <input
              type="checkbox"
              checked={assignee === "me"}
              onChange={(e) =>
                setFilter("assignee", e.target.checked ? "me" : "")
              }
            />
            {t`Assigned to me`}
          </label>
          <FilterSelect
            label={t`Assignee`}
            value={assignee ?? ""}
            onChange={(v) => setFilter("assignee", v)}
            options={[
              { value: "", label: t`Anyone` },
              { value: "me", label: t`Me` },
              { value: "unassigned", label: t`Unassigned` },
              ...memberOptions,
            ]}
          />
          <FilterSelect
            label={t`Status`}
            value={status ?? ""}
            onChange={(v) => setFilter("status", v)}
            options={[
              { value: "", label: t`All open` },
              ...STATUS_ORDER.map((s) => ({ value: s, label: statusLabel(s) })),
            ]}
          />
          <FilterSelect
            label={t`Priority`}
            value={priority ?? ""}
            onChange={(v) => setFilter("priority", v)}
            options={[
              { value: "", label: t`Any` },
              ...PRIORITY_ORDER.map((p) => ({
                value: p,
                label: priorityLabel(p),
              })),
            ]}
          />
          <FilterSelect
            label={t`Due`}
            value={due ?? ""}
            onChange={(v) => setFilter("due", v)}
            options={[
              { value: "", label: t`Any time` },
              { value: "overdue", label: t`Overdue` },
              { value: "week", label: t`Next 7 days` },
              { value: "none", label: t`No due date` },
            ]}
          />
          <FilterSelect
            label={t`Sort`}
            value={sort}
            onChange={(v) => setFilter("sort", v === "due" ? "" : v)}
            options={[
              { value: "due", label: t`Due date` },
              { value: "priority", label: t`Priority` },
            ]}
          />
          {result && (
            <span className="ml-auto text-xs text-light-900 dark:text-dark-900">
              {t`${result.total} cards`}
            </span>
          )}
        </div>

        {body}
      </div>
    </>
  );
}

function Badge({
  colour,
  children,
}: {
  colour: string;
  children: React.ReactNode;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs whitespace-nowrap text-neutral-900 dark:text-dark-1000">
      <span
        className="h-2 w-2 rounded-full"
        style={{ backgroundColor: colour }}
      />
      {children}
    </span>
  );
}

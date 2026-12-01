import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { t } from "@lingui/core/macro";
import { twMerge } from "tailwind-merge";

export type ListStatus = "todo" | "in_progress" | "done";
export type Priority =
  "highest" | "high" | "medium" | "low" | "lowest" | "none";

export const STATUS_ORDER: ListStatus[] = ["todo", "in_progress", "done"];
export const PRIORITY_ORDER: Priority[] = [
  "highest",
  "high",
  "medium",
  "low",
  "lowest",
  "none",
];

export const STATUS_COLOURS: Record<ListStatus, string> = {
  todo: "#a855f7",
  in_progress: "#3b82f6",
  done: "#22c55e",
};

export const PRIORITY_COLOURS: Record<Priority, string> = {
  highest: "#dc2626",
  high: "#f97316",
  medium: "#eab308",
  low: "#3b82f6",
  lowest: "#64748b",
  none: "#cbd5e1",
};

export const statusLabel = (status: ListStatus) =>
  ({
    todo: t`To Do`,
    in_progress: t`In Progress`,
    done: t`Done`,
  })[status];

export const priorityLabel = (priority: Priority) =>
  ({
    highest: t`Highest`,
    high: t`High`,
    medium: t`Medium`,
    low: t`Low`,
    lowest: t`Lowest`,
    none: t`No priority`,
  })[priority];

export const queryString = (value: string | string[] | undefined) =>
  typeof value === "string" && value.length > 0 ? value : undefined;

// Builds a /reports/work link that keeps the current board filter.
export const workHref = (
  boardPublicId: string | undefined,
  filters: Record<string, string>,
) => {
  const params = new URLSearchParams(filters);
  if (boardPublicId) params.set("boardPublicId", boardPublicId);
  const qs = params.toString();
  return `/reports/work${qs ? `?${qs}` : ""}`;
};

export function Panel({
  title,
  description,
  children,
  className,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={twMerge(
        "rounded-lg border border-light-300 bg-light-50 p-5 dark:border-dark-300 dark:bg-dark-50",
        className,
      )}
    >
      <h2 className="text-sm font-semibold text-neutral-900 dark:text-dark-1000">
        {title}
      </h2>
      {description && (
        <p className="mt-1 text-xs text-light-900 dark:text-dark-900">
          {description}
        </p>
      )}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function PanelState({
  state,
  emptyText,
}: {
  state: "loading" | "error" | "empty";
  emptyText?: string;
}) {
  if (state === "loading")
    return (
      <div className="space-y-2">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-4 animate-pulse rounded bg-light-200 dark:bg-dark-200"
          />
        ))}
      </div>
    );
  return (
    <p
      className={twMerge(
        "text-sm",
        state === "error"
          ? "text-red-600 dark:text-red-400"
          : "text-light-900 dark:text-dark-900",
      )}
    >
      {state === "error"
        ? t`Could not load this. Refresh the page to try again.`
        : (emptyText ?? t`Nothing to show yet.`)}
    </p>
  );
}

export function ReportsHeader({
  boards,
  boardPublicId,
}: {
  boards: { publicId: string; name: string }[] | undefined;
  boardPublicId: string | undefined;
}) {
  const router = useRouter();
  const tabs = [
    { href: "/reports", label: t`Dashboard` },
    { href: "/reports/work", label: t`Team work` },
  ];

  const setBoard = (value: string) => {
    const query = { ...router.query };
    if (value) query.boardPublicId = value;
    else delete query.boardPublicId;
    void router.replace({ pathname: router.pathname, query }, undefined, {
      shallow: true,
    });
  };

  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-6">
        <h1 className="font-bold tracking-tight text-neutral-900 sm:text-base dark:text-dark-1000">
          {t`Reports`}
        </h1>
        <nav className="flex gap-4 text-sm">
          {tabs.map((tab) => (
            <Link
              key={tab.href}
              href={{
                pathname: tab.href,
                query: boardPublicId ? { boardPublicId } : {},
              }}
              className={twMerge(
                "border-b-2 pb-1 text-light-900 dark:text-dark-900",
                router.pathname === tab.href
                  ? "border-neutral-900 text-neutral-900 dark:border-dark-1000 dark:text-dark-1000"
                  : "border-transparent hover:text-neutral-900 dark:hover:text-dark-1000",
              )}
            >
              {tab.label}
            </Link>
          ))}
        </nav>
      </div>
      <FilterSelect
        label={t`Board`}
        value={boardPublicId ?? ""}
        onChange={setBoard}
        options={[
          { value: "", label: t`All boards` },
          ...(boards ?? []).map((b) => ({ value: b.publicId, label: b.name })),
        ]}
      />
    </div>
  );
}

export function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="flex items-center gap-2 text-xs text-light-900 dark:text-dark-900">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="rounded-md border border-light-300 bg-light-50 px-2 py-1 text-sm text-neutral-900 dark:border-dark-300 dark:bg-dark-100 dark:text-dark-1000"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

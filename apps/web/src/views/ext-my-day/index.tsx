import type { ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { t } from "@lingui/core/macro";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { useEffect, useMemo, useState } from "react";
import {
  HiChevronDown,
  HiChevronRight,
  HiOutlinePlus,
  HiOutlineXMark,
} from "react-icons/hi2";
import { twMerge } from "tailwind-merge";

import {
  getGetMyDayQueryKey,
  useAddToMyDay,
  useGetMyDay,
  useGetReportCards,
  useRemoveFromMyDay,
} from "@kan/api-client/ext-hooks";

import { PageHead } from "~/components/PageHead";
import { useLocalisation } from "~/hooks/useLocalisation";
import { usePopup } from "~/providers/popup";
import { useWorkspace } from "~/providers/workspace";
import { Panel, PanelState } from "~/views/ext-reports/shared";
import { groupAssigned, localDay, suggestions } from "./groups";

interface RowCard {
  publicId: string;
  title: string;
  dueDate: string | null;
  boardName: string;
  listName: string;
  done?: boolean;
}

function CardRow({
  card,
  now,
  action,
}: {
  card: RowCard;
  now: Date;
  action: ReactNode;
}) {
  const router = useRouter();
  const { dateLocale } = useLocalisation();
  const href = `/cards/${card.publicId}`;
  const due = card.dueDate ? new Date(card.dueDate) : null;
  const overdue = !!due && !card.done && due < now;

  return (
    <li
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("a, button")) return;
        void router.push(href);
      }}
      className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 hover:bg-light-100 dark:hover:bg-dark-100"
    >
      <div className="min-w-0 flex-1">
        <Link
          href={href}
          className={twMerge(
            "block truncate text-sm text-neutral-900 hover:underline dark:text-dark-1000",
            card.done && "text-light-900 line-through dark:text-dark-900",
          )}
        >
          {card.title}
        </Link>
        <span className="block truncate text-xs text-light-900 dark:text-dark-900">
          {card.boardName} · {card.listName}
        </span>
      </div>
      {card.done && (
        <span className="rounded bg-light-200 px-1.5 py-0.5 text-xs text-light-1000 dark:bg-dark-200 dark:text-dark-1000">
          {t`Done`}
        </span>
      )}
      {due && (
        <span
          className={twMerge(
            "text-xs whitespace-nowrap",
            overdue
              ? "text-red-600 dark:text-red-400"
              : "text-light-900 dark:text-dark-900",
          )}
        >
          {format(due, "d MMM", { locale: dateLocale })}
        </span>
      )}
      {action}
    </li>
  );
}

function IconButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="flex h-7 w-7 flex-none items-center justify-center rounded-[5px] text-light-900 hover:bg-light-200 hover:text-light-1000 disabled:opacity-50 dark:text-dark-900 dark:hover:bg-dark-200 dark:hover:text-dark-1000"
    >
      {children}
    </button>
  );
}

export default function MyDayView() {
  const router = useRouter();
  const { workspace } = useWorkspace();
  const { dateLocale } = useLocalisation();
  const queryClient = useQueryClient();
  const { showPopup } = usePopup();
  const ready = router.isReady && workspace.publicId.length >= 12;

  // Re-evaluated each minute so the page rolls over at local midnight.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(id);
  }, []);
  const day = localDay(now);

  const myDayQuery = useGetMyDay(
    workspace.publicId,
    { day },
    { query: { enabled: ready, select: (res) => res.data } },
  );
  const pins =
    myDayQuery.data && "items" in myDayQuery.data
      ? myDayQuery.data.items
      : undefined;

  const assignedQuery = useGetReportCards(
    workspace.publicId,
    { assignee: "me", sort: "due" },
    { query: { enabled: ready, select: (res) => res.data } },
  );
  const assigned =
    assignedQuery.data && "items" in assignedQuery.data
      ? assignedQuery.data
      : undefined;

  const onError = () =>
    showPopup({
      header: t`Could not update My Day`,
      message: t`Please try again.`,
      icon: "error",
    });
  const refresh = () =>
    queryClient.invalidateQueries({
      queryKey: getGetMyDayQueryKey(workspace.publicId),
    });
  const add = useAddToMyDay({ mutation: { onSuccess: refresh, onError } });
  const remove = useRemoveFromMyDay({
    mutation: { onSuccess: refresh, onError },
  });
  const busy = add.isPending || remove.isPending;

  const pinnedIds = useMemo(
    () => new Set(pins?.map((p) => p.card.publicId)),
    [pins],
  );
  const assignedRows: RowCard[] = useMemo(
    () =>
      (assigned?.items ?? []).map((card) => ({
        publicId: card.publicId,
        title: card.title,
        dueDate: card.dueDate,
        boardName: card.board.name,
        listName: card.listName,
      })),
    [assigned],
  );
  const groups = useMemo(
    () => groupAssigned(assignedRows, now, workspace.weekStartDay),
    [assignedRows, now, workspace.weekStartDay],
  );
  const suggested = useMemo(
    () => suggestions(assignedRows, pinnedIds, now),
    [assignedRows, pinnedIds, now],
  );
  const [showSuggestions, setShowSuggestions] = useState(true);

  const pinButton = (card: RowCard) =>
    pinnedIds.has(card.publicId) ? (
      <span className="w-7 flex-none text-center text-xs text-light-900 dark:text-dark-900">
        ✓
      </span>
    ) : (
      <IconButton
        label={t`Add to My Day`}
        disabled={busy || !pins}
        onClick={() =>
          add.mutate({ cardPublicId: card.publicId, params: { day } })
        }
      >
        <HiOutlinePlus className="h-4 w-4" aria-hidden="true" />
      </IconButton>
    );

  let myDayBody: ReactNode;
  if (!ready || myDayQuery.isPending)
    myDayBody = <PanelState state="loading" />;
  else if (myDayQuery.isError || !pins)
    myDayBody = <PanelState state="error" />;
  else if (pins.length === 0)
    myDayBody = (
      <PanelState
        state="empty"
        emptyText={t`Nothing planned yet. Add cards from Suggestions, Assigned to me or a card's menu.`}
      />
    );
  else
    myDayBody = (
      <ul className="-mx-2">
        {pins.map((pin) => (
          <CardRow
            key={pin.card.publicId}
            now={now}
            card={{
              publicId: pin.card.publicId,
              title: pin.card.title,
              dueDate: pin.card.dueDate,
              boardName: pin.board.name,
              listName: pin.list.name,
              done: pin.status === "done",
            }}
            action={
              <IconButton
                label={t`Remove from My Day`}
                disabled={busy}
                onClick={() =>
                  remove.mutate({
                    cardPublicId: pin.card.publicId,
                    params: { day },
                  })
                }
              >
                <HiOutlineXMark className="h-4 w-4" aria-hidden="true" />
              </IconButton>
            }
          />
        ))}
      </ul>
    );

  const assignedState: ReactNode =
    !ready || assignedQuery.isPending ? (
      <PanelState state="loading" />
    ) : assignedQuery.isError || !assigned ? (
      <PanelState state="error" />
    ) : null;

  let suggestionsBody: ReactNode = assignedState;
  if (!suggestionsBody) {
    if (myDayQuery.isError) suggestionsBody = <PanelState state="error" />;
    else if (suggested.length === 0)
      suggestionsBody = (
        <PanelState
          state="empty"
          emptyText={t`No other cards of yours are due today.`}
        />
      );
    else
      suggestionsBody = (
        <ul className="-mx-2">
          {suggested.map((card) => (
            <CardRow
              key={card.publicId}
              card={card}
              now={now}
              action={pinButton(card)}
            />
          ))}
        </ul>
      );
  }

  const groupList = [
    { key: "overdue", label: t`Overdue`, cards: groups.overdue },
    { key: "today", label: t`Today`, cards: groups.today },
    { key: "thisWeek", label: t`This week`, cards: groups.thisWeek },
    { key: "later", label: t`Later`, cards: groups.later },
    { key: "noDate", label: t`No date`, cards: groups.noDate },
  ].filter((group) => group.cards.length > 0);

  const assignedBody: ReactNode =
    (assignedState ?? groupList.length === 0) ? (
      <PanelState
        state="empty"
        emptyText={t`No open cards are assigned to you.`}
      />
    ) : (
      <div className="space-y-5">
        {assigned?.truncated && (
          <p className="text-xs text-light-900 dark:text-dark-900">
            {t`Showing the first ${assigned.items.length} of ${assigned.total} cards.`}
          </p>
        )}
        {groupList.map((group) => (
          <div key={group.key}>
            <h3 className="mb-1 text-xs font-semibold text-light-900 dark:text-dark-900">
              {group.label}{" "}
              <span className="font-normal">{group.cards.length}</span>
            </h3>
            <ul className="-mx-2">
              {group.cards.map((card) => (
                <CardRow
                  key={card.publicId}
                  card={card}
                  now={now}
                  action={pinButton(card)}
                />
              ))}
            </ul>
          </div>
        ))}
      </div>
    );

  return (
    <>
      <PageHead title={t`My Day | ${workspace.name}`} />
      <div className="m-auto h-full max-w-[900px] space-y-6 p-6 px-5 md:px-12 md:py-10">
        <header>
          <h1 className="text-lg font-bold text-neutral-900 dark:text-dark-1000">
            {t`My Day`}
          </h1>
          <p className="mt-1 text-sm text-light-900 dark:text-dark-900">
            {format(now, "EEEE d MMMM", { locale: dateLocale })}
          </p>
        </header>

        <Panel title={t`My Day`}>{myDayBody}</Panel>

        <section className="rounded-lg border border-light-300 bg-light-50 p-5 dark:border-dark-300 dark:bg-dark-50">
          <button
            type="button"
            onClick={() => setShowSuggestions(!showSuggestions)}
            aria-expanded={showSuggestions}
            className="flex w-full items-center gap-1.5 text-left text-sm font-semibold text-neutral-900 dark:text-dark-1000"
          >
            {showSuggestions ? (
              <HiChevronDown className="h-4 w-4" aria-hidden="true" />
            ) : (
              <HiChevronRight className="h-4 w-4" aria-hidden="true" />
            )}
            {t`Suggestions`}
            {!assignedState && (
              <span className="font-normal text-light-900 dark:text-dark-900">
                {suggested.length}
              </span>
            )}
          </button>
          {showSuggestions && <div className="mt-4">{suggestionsBody}</div>}
        </section>

        <Panel
          title={t`Assigned to me`}
          description={t`Open cards assigned to you on boards you can open.`}
        >
          {assignedBody}
        </Panel>
      </div>
    </>
  );
}

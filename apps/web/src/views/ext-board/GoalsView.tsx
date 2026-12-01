import type { FormEvent, ReactNode } from "react";
import Link from "next/link";
import { t } from "@lingui/core/macro";
import { useQueryClient } from "@tanstack/react-query";
import { format, parseISO } from "date-fns";
import { useMemo, useState } from "react";
import {
  HiCheckCircle,
  HiChevronDown,
  HiEllipsisHorizontal,
  HiMiniPlus,
  HiOutlinePencil,
  HiOutlineTrash,
  HiOutlineTrophy,
  HiXMark,
} from "react-icons/hi2";
import { twMerge } from "tailwind-merge";

import type { GoalDtoOutput } from "@kan/api-client/ext-hooks";
import {
  createGoal,
  deleteGoal,
  getGetBoardGoalsQueryKey,
  linkGoalCard,
  unlinkGoalCard,
  updateGoal,
  useGetBoardGoals,
} from "@kan/api-client/ext-hooks";
import { useGetBoard } from "@kan/api-client/hooks";

import type { GoalStatus } from "./goals";
import Avatar from "~/components/Avatar";
import Button from "~/components/Button";
import Dropdown from "~/components/Dropdown";
import { useLocalisation } from "~/hooks/useLocalisation";
import { usePopup } from "~/providers/popup";
import { getAvatarUrl } from "~/utils/helpers";
import { PRIORITY_COLOURS, priorityLabel } from "~/views/ext-reports/shared";
import { GOAL_STATUS_CLASSES, GOAL_STATUSES, isGoalOverdue } from "./goals";

type Goal = GoalDtoOutput;

interface GoalsViewProps {
  boardPublicId: string;
  cardPrefix: string | null;
  getCardHref: (cardPublicId: string) => string;
  canEditCard: boolean;
  isLocked: boolean;
  upgradeUrl: string;
}

const goalStatusLabel = (status: GoalStatus) =>
  ({
    not_started: t`Not started`,
    on_track: t`On track`,
    at_risk: t`At risk`,
    behind: t`Behind`,
    done: t`Done`,
    cancelled: t`Cancelled`,
  })[status];

const inputClass =
  "rounded-md border border-light-300 bg-white px-2.5 py-1.5 text-sm text-light-1000 focus:border-light-600 focus:outline-hidden dark:border-dark-300 dark:bg-dark-100 dark:text-dark-1000";

function useGoalWrites(boardPublicId: string) {
  const queryClient = useQueryClient();
  const { showPopup } = usePopup();
  return async (write: () => Promise<unknown>) => {
    try {
      await write();
      return true;
    } catch (error) {
      const status = (error as { status?: number }).status;
      showPopup({
        header: t`Unable to save goal`,
        message:
          status === 400 && error instanceof Error
            ? error.message
            : t`Please try again later, or contact customer support.`,
        icon: "error",
      });
      return false;
    } finally {
      await queryClient.invalidateQueries({
        queryKey: getGetBoardGoalsQueryKey(boardPublicId),
      });
    }
  };
}

export function GoalsView({
  boardPublicId,
  cardPrefix,
  getCardHref,
  canEditCard,
  isLocked,
  upgradeUrl,
}: GoalsViewProps) {
  const goals = useGetBoardGoals(boardPublicId, {
    query: {
      enabled: !!boardPublicId && !isLocked,
      select: (res) => res.data.goals,
    },
  });
  const save = useGoalWrites(boardPublicId);
  const [adding, setAdding] = useState(false);

  if (isLocked)
    return (
      <Frame>
        <div className="flex h-full items-start justify-center pt-16">
          <div className="w-full max-w-88 rounded-xl border border-light-600 bg-light-50 p-7 text-center shadow-lg dark:border-dark-600 dark:bg-dark-50">
            <div className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-xl border border-light-300 bg-light-200 text-light-1000 dark:border-dark-600 dark:bg-dark-200 dark:text-dark-1000">
              <HiOutlineTrophy className="h-4 w-4" />
            </div>
            <h3 className="mb-2 text-base font-bold text-light-1000 dark:text-dark-1000">
              {t`Track what the work is for`}
            </h3>
            <p className="mb-5 text-sm leading-relaxed text-light-900 dark:text-dark-900">
              {t`Set goals for the board and see how their cards are progressing. Available on paid plans.`}
            </p>
            <Button href={upgradeUrl} fullWidth>
              {t`Upgrade`}
            </Button>
          </div>
        </div>
      </Frame>
    );

  if (goals.isPending)
    return (
      <Frame>
        <div className="space-y-3" aria-busy="true">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="h-32 animate-pulse rounded-lg bg-light-200 dark:bg-dark-100"
            />
          ))}
        </div>
      </Frame>
    );

  if (goals.isError)
    return (
      <Frame>
        <div className="py-16 text-center">
          <p className="mb-3 text-sm text-light-1000 dark:text-dark-1000">
            {t`Unable to load goals`}
          </p>
          <Button variant="secondary" onClick={() => void goals.refetch()}>
            {t`Try again`}
          </Button>
        </div>
      </Frame>
    );

  const addButton = canEditCard && !adding && (
    <Button
      variant="secondary"
      iconLeft={<HiMiniPlus className="h-4 w-4" />}
      onClick={() => setAdding(true)}
    >
      {t`Add goal`}
    </Button>
  );

  return (
    <Frame>
      <div className="mx-auto max-w-5xl space-y-3">
        {goals.data.length > 0 && <div className="flex">{addButton}</div>}
        {adding && (
          <AddGoalForm
            onCancel={() => setAdding(false)}
            onSubmit={async (fields) => {
              const ok = await save(() => createGoal(boardPublicId, fields));
              if (ok) setAdding(false);
            }}
          />
        )}
        {goals.data.length === 0 && !adding ? (
          <div className="py-16 text-center">
            <p className="mb-4 text-sm text-light-900 dark:text-dark-900">
              {t`No goals yet`}
            </p>
            {addButton}
          </div>
        ) : (
          goals.data.map((goal) => (
            <GoalPanel
              key={goal.publicId}
              goal={goal}
              boardPublicId={boardPublicId}
              cardPrefix={cardPrefix}
              getCardHref={getCardHref}
              canEdit={canEditCard}
              save={save}
            />
          ))
        )}
      </div>
    </Frame>
  );
}

function AddGoalForm({
  onSubmit,
  onCancel,
}: {
  onSubmit: (fields: {
    name: string;
    endDate: string | null;
    status: GoalStatus;
  }) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [endDate, setEndDate] = useState("");
  const [status, setStatus] = useState<GoalStatus>("not_started");
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    await onSubmit({ name: name.trim(), endDate: endDate || null, status });
    setBusy(false);
  };
  return (
    <form
      onSubmit={(event) => void submit(event)}
      onKeyDown={(event) => event.key === "Escape" && onCancel()}
      className="flex flex-wrap items-end gap-3 rounded-lg border border-light-300 bg-light-50 p-4 dark:border-dark-300 dark:bg-dark-50"
    >
      <label className="flex min-w-60 flex-1 flex-col gap-1 text-xs text-light-900 dark:text-dark-900">
        {t`Goal`}
        <input
          autoFocus
          required
          maxLength={200}
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder={t`What should this board achieve?`}
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1 text-xs text-light-900 dark:text-dark-900">
        {t`End date`}
        <input
          type="date"
          value={endDate}
          onChange={(event) => setEndDate(event.target.value)}
          className={inputClass}
        />
      </label>
      <label className="flex flex-col gap-1 text-xs text-light-900 dark:text-dark-900">
        {t`Status`}
        <select
          value={status}
          onChange={(event) => setStatus(event.target.value as GoalStatus)}
          className={inputClass}
        >
          {GOAL_STATUSES.map((value) => (
            <option key={value} value={value}>
              {goalStatusLabel(value)}
            </option>
          ))}
        </select>
      </label>
      <div className="flex gap-2">
        <Button type="submit" disabled={!name.trim() || busy}>
          {t`Add goal`}
        </Button>
        <Button variant="secondary" type="button" onClick={onCancel}>
          {t`Cancel`}
        </Button>
      </div>
    </form>
  );
}

function GoalPanel({
  goal,
  boardPublicId,
  cardPrefix,
  getCardHref,
  canEdit,
  save,
}: {
  goal: Goal;
  boardPublicId: string;
  cardPrefix: string | null;
  getCardHref: (cardPublicId: string) => string;
  canEdit: boolean;
  save: (write: () => Promise<unknown>) => Promise<boolean>;
}) {
  const { dateLocale } = useLocalisation();
  const [collapsed, setCollapsed] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [editingDescription, setEditingDescription] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [picking, setPicking] = useState(false);

  const status = goal.status;
  const overdue = isGoalOverdue(goal.endDate, status, new Date());
  const { done, total } = goal.progress;
  const percent = total ? Math.round((done / total) * 100) : 0;
  const update = (fields: Parameters<typeof updateGoal>[1]) =>
    save(() => updateGoal(goal.publicId, fields));

  return (
    <section
      aria-label={goal.name}
      className="rounded-lg border border-light-300 bg-light-50 dark:border-dark-300 dark:bg-dark-50"
    >
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 p-4">
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          aria-expanded={!collapsed}
          aria-label={collapsed ? t`Expand goal` : t`Collapse goal`}
          className="rounded p-0.5 text-light-900 hover:bg-light-200 dark:text-dark-900 dark:hover:bg-dark-200"
        >
          <HiChevronDown
            className={twMerge(
              "h-4 w-4 transition-transform",
              collapsed && "-rotate-90",
            )}
          />
        </button>
        {editingName ? (
          <InlineText
            initial={goal.name}
            maxLength={200}
            label={t`Goal name`}
            onDone={async (value) => {
              setEditingName(false);
              if (value && value !== goal.name) await update({ name: value });
            }}
          />
        ) : (
          <h3 className="min-w-0 flex-1 text-sm font-semibold text-light-1000 dark:text-dark-1000">
            {canEdit ? (
              <button
                type="button"
                onClick={() => setEditingName(true)}
                className="max-w-full truncate text-left hover:underline"
                title={t`Rename goal`}
              >
                {goal.name}
              </button>
            ) : (
              goal.name
            )}
          </h3>
        )}
        {canEdit ? (
          <Dropdown
            ariaLabel={t`Change status`}
            buttonClassName="h-auto w-auto rounded-full p-0 hover:bg-transparent"
            items={GOAL_STATUSES.map((value) => ({
              label: goalStatusLabel(value),
              action:
                value === status
                  ? undefined
                  : () => void update({ status: value }),
            }))}
          >
            <StatusChip status={status} />
          </Dropdown>
        ) : (
          <StatusChip status={status} />
        )}
        {canEdit ? (
          <input
            type="date"
            aria-label={t`End date`}
            value={goal.endDate ?? ""}
            onChange={(event) =>
              void update({ endDate: event.target.value || null })
            }
            className={twMerge(
              "rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-xs text-light-900 hover:border-light-300 dark:text-dark-900 dark:hover:border-dark-300",
              overdue && "text-red-600 dark:text-red-400",
            )}
          />
        ) : (
          goal.endDate && (
            <span
              className={twMerge(
                "text-xs text-light-900 dark:text-dark-900",
                overdue && "text-red-600 dark:text-red-400",
              )}
            >
              {format(parseISO(goal.endDate), "d MMM yyyy", {
                locale: dateLocale,
              })}
            </span>
          )
        )}
        <span className="text-xs text-light-900 dark:text-dark-900">
          {total === 1 ? t`1 task` : t`${total} tasks`}
        </span>
        <div className="flex items-center gap-2">
          <div
            className="h-1.5 w-28 overflow-hidden rounded-full bg-light-200 dark:bg-dark-200"
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={done}
            aria-label={t`Progress`}
          >
            <div
              className="h-full rounded-full bg-green-500"
              style={{ width: `${percent}%` }}
            />
          </div>
          <span className="text-xs text-light-900 dark:text-dark-900">
            {t`${done} of ${total} done`}
          </span>
        </div>
        {canEdit && (
          <Dropdown
            ariaLabel={t`Goal options`}
            items={[
              {
                label: t`Edit description`,
                icon: <HiOutlinePencil />,
                action: () => setEditingDescription(true),
              },
              {
                label: t`Delete goal`,
                icon: <HiOutlineTrash />,
                action: () => setConfirmDelete(true),
              },
            ]}
          >
            <HiEllipsisHorizontal className="h-4 w-4 text-light-900 dark:text-dark-900" />
          </Dropdown>
        )}
      </header>

      {confirmDelete && (
        <div className="mx-4 mb-3 flex flex-wrap items-center gap-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-900/20 dark:text-red-300">
          <span className="flex-1">
            {t`Delete this goal? Its cards stay on the board.`}
          </span>
          <Button
            variant="secondary"
            onClick={() => void save(() => deleteGoal(goal.publicId))}
          >
            {t`Delete`}
          </Button>
          <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
            {t`Cancel`}
          </Button>
        </div>
      )}

      {!collapsed && (
        <div className="border-t border-light-200 px-4 pt-3 pb-4 dark:border-dark-200">
          {editingDescription ? (
            <DescriptionEditor
              initial={goal.description ?? ""}
              onCancel={() => setEditingDescription(false)}
              onSave={async (value) => {
                const ok = await update({ description: value || null });
                if (ok) setEditingDescription(false);
              }}
            />
          ) : (
            goal.description && (
              <p className="mb-3 text-sm whitespace-pre-line text-light-900 dark:text-dark-900">
                {goal.description}
              </p>
            )
          )}

          {goal.cards.length > 0 ? (
            <table className="w-full text-left text-sm">
              <thead className="text-xs text-light-900 dark:text-dark-900">
                <tr>
                  <th className="py-1.5 pr-3 font-normal">{t`Card`}</th>
                  <th className="py-1.5 pr-3 font-normal">{t`Assignees`}</th>
                  <th className="py-1.5 pr-3 font-normal">{t`Priority`}</th>
                  <th className="py-1.5 pr-3 font-normal">{t`Due`}</th>
                  {canEdit && (
                    <th className="w-8 py-1.5">
                      <span className="sr-only">{t`Unlink`}</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {goal.cards.map((card) => {
                  const isDone = card.status === "done";
                  const due = card.dueDate ? new Date(card.dueDate) : null;
                  const late =
                    !isDone &&
                    !!due &&
                    due < new Date(new Date().toDateString());
                  return (
                    <tr
                      key={card.publicId}
                      className="border-t border-light-200 dark:border-dark-200"
                    >
                      <td className="py-2 pr-3">
                        <div className="flex min-w-0 items-center gap-2">
                          {cardPrefix && card.cardNumber != null && (
                            <span className="flex-none text-xs text-light-900 dark:text-dark-900">
                              {`${cardPrefix}-${card.cardNumber}`}
                            </span>
                          )}
                          {isDone && (
                            <HiCheckCircle
                              className="h-3.5 w-3.5 flex-none text-green-600 dark:text-green-500"
                              aria-label={t`Done`}
                            />
                          )}
                          <Link
                            href={getCardHref(card.publicId)}
                            className={twMerge(
                              "truncate text-light-1000 hover:underline dark:text-dark-1000",
                              isDone &&
                                "text-light-900 line-through dark:text-dark-900",
                            )}
                          >
                            {card.title}
                          </Link>
                        </div>
                      </td>
                      <td className="py-2 pr-3">
                        <span className="flex -space-x-1">
                          {card.assignees.slice(0, 3).map((person) => (
                            <Avatar
                              key={person.publicId}
                              size="xs"
                              name={person.name ?? ""}
                              email=""
                              imageUrl={
                                person.image
                                  ? getAvatarUrl(person.image)
                                  : undefined
                              }
                            />
                          ))}
                        </span>
                      </td>
                      <td className="py-2 pr-3">
                        {card.priority !== "none" && (
                          <span className="flex items-center gap-1.5 text-xs text-light-1000 dark:text-dark-1000">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{
                                backgroundColor:
                                  PRIORITY_COLOURS[card.priority],
                              }}
                            />
                            {priorityLabel(card.priority)}
                          </span>
                        )}
                      </td>
                      <td
                        className={twMerge(
                          "py-2 pr-3 text-xs text-light-900 dark:text-dark-900",
                          late && "text-red-600 dark:text-red-400",
                        )}
                      >
                        {due && format(due, "d MMM", { locale: dateLocale })}
                      </td>
                      {canEdit && (
                        <td className="py-2 text-right">
                          <button
                            type="button"
                            aria-label={t`Unlink ${card.title}`}
                            title={t`Remove from goal`}
                            onClick={() =>
                              void save(() =>
                                unlinkGoalCard(goal.publicId, card.publicId),
                              )
                            }
                            className="rounded p-1 text-light-900 hover:bg-light-200 dark:text-dark-900 dark:hover:bg-dark-200"
                          >
                            <HiXMark className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <p className="py-2 text-sm text-light-900 dark:text-dark-900">
              {t`No tasks linked yet`}
            </p>
          )}

          {canEdit &&
            (picking ? (
              <CardPicker
                boardPublicId={boardPublicId}
                cardPrefix={cardPrefix}
                linked={goal.cards.map((card) => card.publicId)}
                onClose={() => setPicking(false)}
                onPick={(cardPublicId) =>
                  save(() => linkGoalCard(goal.publicId, cardPublicId))
                }
              />
            ) : (
              <button
                type="button"
                onClick={() => setPicking(true)}
                className="mt-2 flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-light-900 hover:bg-light-200 dark:text-dark-900 dark:hover:bg-dark-200"
              >
                <HiMiniPlus className="h-3.5 w-3.5" />
                {t`Link tasks`}
              </button>
            ))}
        </div>
      )}
    </section>
  );
}

function StatusChip({ status }: { status: GoalStatus }) {
  return (
    <span
      className={twMerge(
        "rounded-full px-2.5 py-0.5 text-xs font-medium",
        GOAL_STATUS_CLASSES[status],
      )}
    >
      {goalStatusLabel(status)}
    </span>
  );
}

function InlineText({
  initial,
  maxLength,
  label,
  onDone,
}: {
  initial: string;
  maxLength: number;
  label: string;
  onDone: (value: string) => Promise<void> | void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <input
      autoFocus
      aria-label={label}
      value={value}
      maxLength={maxLength}
      onChange={(event) => setValue(event.target.value)}
      onBlur={() => void onDone(value.trim())}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
        if (event.key === "Escape") void onDone(initial);
      }}
      className={twMerge(inputClass, "min-w-60 flex-1 py-1 font-semibold")}
    />
  );
}

function DescriptionEditor({
  initial,
  onSave,
  onCancel,
}: {
  initial: string;
  onSave: (value: string) => Promise<void>;
  onCancel: () => void;
}) {
  const [value, setValue] = useState(initial);
  return (
    <div className="mb-3 space-y-2">
      <textarea
        autoFocus
        aria-label={t`Description`}
        value={value}
        maxLength={2000}
        rows={3}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => event.key === "Escape" && onCancel()}
        className={twMerge(inputClass, "w-full")}
      />
      <div className="flex gap-2">
        <Button onClick={() => void onSave(value.trim())}>{t`Save`}</Button>
        <Button variant="secondary" onClick={onCancel}>
          {t`Cancel`}
        </Button>
      </div>
    </div>
  );
}

// Reads its own unfiltered board query, so the board's filter parameters cannot hide cards.
function CardPicker({
  boardPublicId,
  cardPrefix,
  linked,
  onPick,
  onClose,
}: {
  boardPublicId: string;
  cardPrefix: string | null;
  linked: string[];
  onPick: (cardPublicId: string) => Promise<boolean>;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");
  const board = useGetBoard(
    boardPublicId,
    { type: "regular", cardView: "summary" },
    { query: { select: (res) => res.data } },
  );
  const candidates = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return (board.data?.lists ?? []).flatMap((list) =>
      list.cards
        .filter((card) => !linked.includes(card.publicId))
        .filter((card) => {
          if (!needle) return true;
          const number =
            cardPrefix && card.cardNumber != null
              ? `${cardPrefix}-${card.cardNumber}`.toLowerCase()
              : "";
          return (
            card.title.toLowerCase().includes(needle) || number.includes(needle)
          );
        })
        .map((card) => ({ card, listName: list.name })),
    );
  }, [board.data, linked, query, cardPrefix]);

  return (
    <div
      className="mt-3 rounded-md border border-light-300 p-2 dark:border-dark-300"
      onKeyDown={(event) => event.key === "Escape" && onClose()}
    >
      <div className="mb-2 flex items-center gap-2">
        <input
          autoFocus
          type="search"
          aria-label={t`Search cards`}
          placeholder={t`Search cards`}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className={twMerge(inputClass, "flex-1 py-1")}
        />
        <Button variant="secondary" onClick={onClose}>
          {t`Done`}
        </Button>
      </div>
      <PickerBody>
        {board.isPending ? (
          <div className="space-y-1" aria-busy="true">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-7 animate-pulse rounded bg-light-200 dark:bg-dark-200"
              />
            ))}
          </div>
        ) : board.isError ? (
          <p className="p-2 text-xs text-light-900 dark:text-dark-900">
            {t`Unable to load cards`}
          </p>
        ) : candidates.length === 0 ? (
          <p className="p-2 text-xs text-light-900 dark:text-dark-900">
            {query ? t`No cards match` : t`Every card is already linked`}
          </p>
        ) : (
          <ul>
            {candidates.map(({ card, listName }) => (
              <li key={card.publicId}>
                <button
                  type="button"
                  onClick={() => void onPick(card.publicId)}
                  className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm text-light-1000 hover:bg-light-200 dark:text-dark-1000 dark:hover:bg-dark-200"
                >
                  {cardPrefix && card.cardNumber != null && (
                    <span className="flex-none text-xs text-light-900 dark:text-dark-900">
                      {`${cardPrefix}-${card.cardNumber}`}
                    </span>
                  )}
                  <span className="min-w-0 flex-1 truncate">{card.title}</span>
                  <span className="flex-none text-xs text-light-900 dark:text-dark-900">
                    {listName}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </PickerBody>
    </div>
  );
}

function PickerBody({ children }: { children: ReactNode }) {
  return <div className="max-h-64 overflow-y-auto">{children}</div>;
}

function Frame({ children }: { children: ReactNode }) {
  return (
    <div className="relative z-0 h-full overflow-auto px-5 pb-10 md:px-8">
      {children}
    </div>
  );
}

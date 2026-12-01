import type { DragEndEvent, DragStartEvent } from "@dnd-kit/core";
import type { ReactNode } from "react";
import Link from "next/link";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { t } from "@lingui/core/macro";
import { format } from "date-fns";
import { useMemo, useState } from "react";
import {
  HiChevronDown,
  HiChevronRight,
  HiOutlinePlusSmall,
  HiOutlineUserGroup,
} from "react-icons/hi2";
import { twMerge } from "tailwind-merge";

import type { ListStatus } from "@kan/shared/ext";

import type { PeopleCard, PeopleColumn } from "./people";
import type { BoardDetail, BoardQueryParams } from "~/utils/boardCache";
import type { BoardCard } from "~/views/board/types";
import Avatar from "~/components/Avatar";
import Button from "~/components/Button";
import LabelIcon from "~/components/LabelIcon";
import { useLocalisation } from "~/hooks/useLocalisation";
import { getAvatarUrl, isPlaceholderPublicId } from "~/utils/helpers";
import { buildPeopleColumns, UNASSIGNED_COLUMN } from "./people";
import { useReassignCard } from "./useReassignCard";

const SHOW_EVERYONE_KEY = "kan-ext-people-show-everyone";
const DRAG_SEPARATOR = "::";

type PeopleBoardCard = Pick<
  BoardCard,
  "publicId" | "title" | "cardNumber" | "dueDate" | "labels" | "members"
>;

interface PeopleViewProps {
  lists: { publicId: string; name: string; cards: PeopleBoardCard[] }[];
  totalCards: number;
  isLoading: boolean;
  storedStatuses: Record<string, ListStatus | undefined>;
  boardMembers: BoardDetail["workspace"]["members"];
  cardPrefix: string | null;
  getCardHref: (cardPublicId: string) => string;
  canEditCard: boolean;
  canCreateCard: boolean;
  searchActive: boolean;
  isLocked: boolean;
  upgradeUrl: string;
  queryParams: BoardQueryParams;
  onAddCard: (memberPublicId: string | null) => void;
}

const dragId = (columnKey: string, cardPublicId: string) =>
  `${columnKey}${DRAG_SEPARATOR}${cardPublicId}`;

const parseDragId = (id: string) => {
  const [columnKey = "", cardPublicId = ""] = id.split(DRAG_SEPARATOR);
  return { columnKey, cardPublicId };
};

export function PeopleView({
  lists,
  totalCards,
  isLoading,
  storedStatuses,
  boardMembers,
  cardPrefix,
  getCardHref,
  canEditCard,
  canCreateCard,
  searchActive,
  isLocked,
  upgradeUrl,
  queryParams,
  onAddCard,
}: PeopleViewProps) {
  // Only rendered after board data loads client-side, so no hydration mismatch.
  const [showEveryone, setShowEveryone] = useState(
    () => localStorage.getItem(SHOW_EVERYONE_KEY) === "1",
  );
  const toggleShowEveryone = () => {
    const next = !showEveryone;
    setShowEveryone(next);
    localStorage.setItem(SHOW_EVERYONE_KEY, next ? "1" : "0");
  };

  const columns = useMemo(
    () =>
      buildPeopleColumns(
        lists,
        storedStatuses,
        boardMembers,
        showEveryone,
        new Date(),
      ),
    [lists, storedStatuses, boardMembers, showEveryone],
  );

  const reassign = useReassignCard(queryParams);
  const canDrag = canEditCard && !searchActive && !isLocked;
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
  );
  const [activeDrag, setActiveDrag] = useState<string | null>(null);
  const activeCard = useMemo(() => {
    if (!activeDrag) return null;
    const { cardPublicId } = parseDragId(activeDrag);
    for (const list of lists)
      for (const card of list.cards)
        if (card.publicId === cardPublicId) return card;
    return null;
  }, [activeDrag, lists]);

  const handleDragStart = ({ active }: DragStartEvent) =>
    setActiveDrag(String(active.id));

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    setActiveDrag(null);
    if (!over) return;
    const { columnKey: from, cardPublicId } = parseDragId(String(active.id));
    const to = String(over.id);
    if (from === to) return;
    const card = lists
      .flatMap((list) => list.cards)
      .find((c) => c.publicId === cardPublicId);
    const targetColumn = columns.find((column) => column.key === to);
    if (!card || !targetColumn?.droppable) return;
    reassign.mutate({
      cardPublicId,
      cardMemberPublicIds: card.members.map((member) => member.publicId),
      from,
      to,
      target: boardMembers.find((member) => member.publicId === to) ?? null,
    });
  };

  if (isLoading)
    return (
      <ViewFrame>
        <div className="flex gap-4" aria-busy="true">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-64 w-72 flex-none animate-pulse rounded-lg bg-light-200 dark:bg-dark-100"
            />
          ))}
        </div>
      </ViewFrame>
    );

  if (isLocked)
    return (
      <ViewFrame>
        <div className="flex h-full items-start justify-center pt-16">
          <div className="w-full max-w-88 rounded-xl border border-light-600 bg-light-50 p-7 text-center shadow-lg dark:border-dark-600 dark:bg-dark-50">
            <div className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-xl border border-light-300 bg-light-200 text-light-1000 dark:border-dark-600 dark:bg-dark-200 dark:text-dark-1000">
              <HiOutlineUserGroup className="h-4 w-4" />
            </div>
            <h3 className="mb-2 text-base font-bold text-light-1000 dark:text-dark-1000">
              {t`See who is working on what`}
            </h3>
            <p className="mb-5 text-sm leading-relaxed text-light-900 dark:text-dark-900">
              {t`Every person's cards in one place, with drag and drop to reassign. Available on paid plans.`}
            </p>
            <Button href={upgradeUrl} fullWidth>
              {t`Upgrade`}
            </Button>
          </div>
        </div>
      </ViewFrame>
    );

  const visibleCards = lists.reduce((n, list) => n + list.cards.length, 0);
  if (visibleCards === 0)
    return (
      <ViewFrame>
        <p className="py-16 text-center text-sm text-light-900 dark:text-dark-900">
          {totalCards === 0 ? t`No cards yet` : t`No cards match`}
        </p>
      </ViewFrame>
    );

  return (
    <ViewFrame>
      <div className="mb-3 flex justify-end">
        <label className="flex cursor-pointer items-center gap-2 text-xs text-light-900 dark:text-dark-900">
          <input
            type="checkbox"
            checked={showEveryone}
            onChange={toggleShowEveryone}
            className="h-3.5 w-3.5 rounded border-light-600 dark:border-dark-600"
          />
          {t`Show everyone`}
        </label>
      </div>
      <DndContext
        sensors={sensors}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setActiveDrag(null)}
      >
        <div className="flex min-h-[calc(100%-2.5rem)] items-stretch gap-4">
          {columns.map((column) => (
            <PersonColumn
              key={column.key}
              column={column}
              cardPrefix={cardPrefix}
              getCardHref={getCardHref}
              canDrag={canDrag}
              canAdd={canCreateCard && column.droppable}
              onAddCard={onAddCard}
            />
          ))}
        </div>
        <DragOverlay>
          {activeCard && (
            <CardBody
              card={activeCard}
              cardPrefix={cardPrefix}
              done={false}
              late={false}
              className="shadow-lg"
            />
          )}
        </DragOverlay>
      </DndContext>
    </ViewFrame>
  );
}

function ViewFrame({ children }: { children: ReactNode }) {
  return (
    <div className="relative z-0 h-full overflow-auto px-5 pb-10 md:px-8">
      {children}
    </div>
  );
}

function PersonColumn({
  column,
  cardPrefix,
  getCardHref,
  canDrag,
  canAdd,
  onAddCard,
}: {
  column: PeopleColumn<PeopleBoardCard>;
  cardPrefix: string | null;
  getCardHref: (cardPublicId: string) => string;
  canDrag: boolean;
  canAdd: boolean;
  onAddCard: (memberPublicId: string | null) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: column.key,
    disabled: !column.droppable,
  });
  const [showCompleted, setShowCompleted] = useState(false);
  const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
  const completedCount = column.groups.reduce(
    (n, group) => n + group.cards.filter((card) => card.done).length,
    0,
  );
  const { member } = column;
  const isUnassigned = column.key === UNASSIGNED_COLUMN;

  const toggleGroup = (listPublicId: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(listPublicId)) next.delete(listPublicId);
      else next.add(listPublicId);
      return next;
    });

  return (
    <section
      ref={setNodeRef}
      aria-label={isUnassigned ? t`Unassigned` : column.name}
      className={twMerge(
        "flex w-72 flex-none flex-col gap-3 rounded-lg p-1 pb-16 transition-colors",
        isOver && "bg-light-200 dark:bg-dark-200",
      )}
    >
      <header className="rounded-lg border border-light-300 bg-light-50 p-4 dark:border-dark-300 dark:bg-dark-50">
        <div className="flex items-center gap-2.5">
          {member ? (
            <Avatar
              size="sm"
              name={member.user?.name ?? ""}
              email={member.user?.email ?? member.email}
              imageUrl={
                member.user?.image ? getAvatarUrl(member.user.image) : undefined
              }
            />
          ) : (
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-light-200 text-light-900 dark:bg-dark-200 dark:text-dark-900">
              <HiOutlineUserGroup className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          )}
          <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-light-1000 dark:text-dark-1000">
            {isUnassigned ? t`Unassigned` : column.name}
          </h3>
        </div>
        {!column.droppable && (
          <p className="mt-1 text-xs text-light-900 dark:text-dark-900">
            {t`Can't be assigned on this board`}
          </p>
        )}
        <div
          className={twMerge(
            "mt-3 h-1 rounded-full",
            column.late > 0 ? "bg-red-500" : "bg-blue-500",
          )}
        />
        <dl className="mt-3 grid grid-cols-2 text-xs text-light-900 dark:text-dark-900">
          <div>
            <dt>{t`Incomplete`}</dt>
            <dd className="text-base font-semibold text-light-1000 dark:text-dark-1000">
              {column.incomplete}
            </dd>
          </div>
          <div>
            <dt>{t`Late`}</dt>
            <dd
              className={twMerge(
                "text-base font-semibold text-light-1000 dark:text-dark-1000",
                column.late > 0 && "text-red-600 dark:text-red-400",
              )}
            >
              {column.late}
            </dd>
          </div>
        </dl>
      </header>

      {canAdd && (
        <button
          type="button"
          onClick={() => onAddCard(isUnassigned ? null : column.key)}
          className="flex items-center gap-1.5 rounded-md border border-light-300 bg-light-50 px-3 py-2 text-sm text-light-900 hover:bg-light-100 hover:text-light-1000 dark:border-dark-300 dark:bg-dark-50 dark:text-dark-900 dark:hover:bg-dark-100 dark:hover:text-dark-1000"
        >
          <HiOutlinePlusSmall className="h-4 w-4" aria-hidden="true" />
          {t`Add task`}
        </button>
      )}

      {column.groups.map((group) => {
        const cards = showCompleted
          ? group.cards
          : group.cards.filter((card) => !card.done);
        if (cards.length === 0) return null;
        const isCollapsed = collapsed.has(group.listPublicId);
        return (
          <div key={group.listPublicId}>
            <button
              type="button"
              onClick={() => toggleGroup(group.listPublicId)}
              aria-expanded={!isCollapsed}
              className="flex w-full items-center gap-1.5 px-1 py-1 text-left text-xs font-semibold text-light-1000 dark:text-dark-1000"
            >
              {isCollapsed ? (
                <HiChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <HiChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span className="min-w-0 flex-1 truncate">{group.listName}</span>
              <span className="font-normal text-light-900 dark:text-dark-900">
                {cards.length}
              </span>
            </button>
            {!isCollapsed && (
              <ul className="mt-1 space-y-1.5">
                {cards.map((entry) => (
                  <DraggablePersonCard
                    key={entry.card.publicId}
                    columnKey={column.key}
                    entry={entry}
                    cardPrefix={cardPrefix}
                    href={getCardHref(entry.card.publicId)}
                    disabled={
                      !canDrag || isPlaceholderPublicId(entry.card.publicId)
                    }
                  />
                ))}
              </ul>
            )}
          </div>
        );
      })}

      {column.groups.length === 0 && (
        <p className="px-1 text-xs text-light-900 dark:text-dark-900">
          {t`No cards`}
        </p>
      )}

      {completedCount > 0 && (
        <button
          type="button"
          onClick={() => setShowCompleted(!showCompleted)}
          className="self-start px-1 text-xs text-light-900 hover:text-light-1000 hover:underline dark:text-dark-900 dark:hover:text-dark-1000"
        >
          {showCompleted
            ? t`Hide completed`
            : t`Show completed (${completedCount})`}
        </button>
      )}
    </section>
  );
}

function DraggablePersonCard({
  columnKey,
  entry,
  cardPrefix,
  href,
  disabled,
}: {
  columnKey: string;
  entry: PeopleCard<PeopleBoardCard>;
  cardPrefix: string | null;
  href: string;
  disabled: boolean;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: dragId(columnKey, entry.card.publicId),
    disabled,
  });

  return (
    <li
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      style={{ opacity: isDragging ? 0.4 : 1 }}
    >
      <Link
        href={href}
        data-card-id={entry.card.publicId}
        onClick={(e) => {
          if (isPlaceholderPublicId(entry.card.publicId)) e.preventDefault();
        }}
        className="block"
      >
        <CardBody
          card={entry.card}
          cardPrefix={cardPrefix}
          done={entry.done}
          late={entry.late}
          className={disabled ? "cursor-pointer" : "cursor-grab"}
        />
      </Link>
    </li>
  );
}

function CardBody({
  card,
  cardPrefix,
  done,
  late,
  className,
}: {
  card: PeopleBoardCard;
  cardPrefix: string | null;
  done: boolean;
  late: boolean;
  className?: string;
}) {
  const { dateLocale } = useLocalisation();
  const due = card.dueDate ? new Date(card.dueDate) : null;
  return (
    <div
      className={twMerge(
        "rounded-md border border-light-300 bg-light-50 px-3 py-2.5 hover:bg-light-100 dark:border-dark-300 dark:bg-dark-100 dark:hover:bg-dark-200",
        className,
      )}
    >
      <p
        className={twMerge(
          "text-sm text-light-1000 dark:text-dark-1000",
          done && "text-light-900 line-through dark:text-dark-900",
        )}
      >
        {card.title}
      </p>
      <div className="mt-1.5 flex items-center gap-2 text-xs text-light-900 dark:text-dark-900">
        {cardPrefix && card.cardNumber != null && (
          <span>{`${cardPrefix}-${card.cardNumber}`}</span>
        )}
        {due && (
          <span className={twMerge(late && "text-red-600 dark:text-red-400")}>
            {format(due, "d MMM", { locale: dateLocale })}
          </span>
        )}
        {card.labels.length > 0 && (
          <span className="ml-auto flex items-center gap-1">
            {card.labels.slice(0, 4).map((label) => (
              <LabelIcon key={label.name} colourCode={label.colourCode} />
            ))}
          </span>
        )}
      </div>
    </div>
  );
}

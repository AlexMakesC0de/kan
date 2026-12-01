import { t } from "@lingui/core/macro";
import { useMemo, useState } from "react";
import {
  HiChevronDoubleLeft,
  HiChevronDoubleRight,
  HiOutlinePlusSmall,
} from "react-icons/hi2";

import type { ListStatus } from "@kan/shared/ext";

import type { PendingDueDate } from "./unscheduled";
import { isPlaceholderPublicId } from "~/utils/helpers";
import {
  DraggableCalendarCard,
  DroppableDayCell,
} from "~/views/board/components/CalendarView";
import { UNSCHEDULED_DROP_ID, unscheduledCards } from "./unscheduled";

const COLLAPSED_KEY = "kan-ext-unscheduled-collapsed";

interface PanelCard {
  publicId: string;
  title: string;
  cardNumber: number | null;
  dueDate: string | null;
  labels: { name: string; colourCode: string | null }[];
}

export function UnscheduledPanel({
  lists,
  storedStatuses,
  isLoading,
  pendingMove,
  cardPrefix,
  getCardHref,
  canEditCard,
  canCreateCard,
  onAddCard,
}: {
  lists: { publicId: string; name: string; cards: PanelCard[] }[];
  storedStatuses: Record<string, ListStatus | undefined>;
  isLoading: boolean;
  pendingMove: PendingDueDate | null;
  cardPrefix: string;
  getCardHref: (cardPublicId: string) => string;
  canEditCard: boolean;
  canCreateCard: boolean;
  onAddCard: () => void;
}) {
  // Only rendered after board data loads client-side, so no hydration mismatch.
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem(COLLAPSED_KEY) === "1",
  );
  const toggle = () => {
    const next = !collapsed;
    setCollapsed(next);
    localStorage.setItem(COLLAPSED_KEY, next ? "1" : "0");
  };

  const cards = useMemo(
    () => unscheduledCards(lists, storedStatuses, pendingMove),
    [lists, storedStatuses, pendingMove],
  );

  const iconButton =
    "flex h-7 w-7 items-center justify-center rounded-[5px] text-light-900 hover:bg-light-200 hover:text-light-1000 dark:text-dark-900 dark:hover:bg-dark-200 dark:hover:text-dark-1000";

  if (collapsed)
    return (
      <aside className="hidden w-10 flex-none flex-col items-center gap-2 border-l border-light-300 bg-light-50 py-2 lg:flex dark:border-dark-300 dark:bg-dark-50">
        <button
          type="button"
          onClick={toggle}
          aria-label={t`Show unscheduled cards`}
          className={iconButton}
        >
          <HiChevronDoubleLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        {!isLoading && (
          <span className="text-xs font-semibold text-light-900 dark:text-dark-900">
            {cards.length}
          </span>
        )}
      </aside>
    );

  return (
    <aside className="hidden w-72 flex-none flex-col border-l border-light-300 bg-light-50 lg:flex xl:w-80 dark:border-dark-300 dark:bg-dark-50">
      <div className="flex items-center justify-between gap-2 px-3 py-2.5">
        <h3 className="text-sm font-semibold text-light-1000 dark:text-dark-1000">
          {t`Unscheduled`}
          {!isLoading && (
            <span className="ml-1.5 font-normal text-light-900 dark:text-dark-900">
              {cards.length}
            </span>
          )}
        </h3>
        <div className="flex items-center">
          {canCreateCard && (
            <button
              type="button"
              onClick={onAddCard}
              aria-label={t`Add card`}
              className={iconButton}
            >
              <HiOutlinePlusSmall className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={toggle}
            aria-label={t`Hide unscheduled cards`}
            className={iconButton}
          >
            <HiChevronDoubleRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-2 pb-2">
        <DroppableDayCell
          dayKey={UNSCHEDULED_DROP_ID}
          className="space-y-1.5 p-1"
        >
          {isLoading ? (
            [0, 1, 2].map((i) => (
              <li
                key={i}
                className="h-10 animate-pulse rounded-md bg-light-200 dark:bg-dark-200"
              />
            ))
          ) : cards.length === 0 ? (
            <li className="px-1 py-2 text-sm text-light-900 dark:text-dark-900">
              {t`No unscheduled cards. Drag a card here to clear its due date.`}
            </li>
          ) : (
            cards.map((card) => (
              <DraggableCalendarCard
                key={card.publicId}
                card={card}
                href={getCardHref(card.publicId)}
                ticketNumber={
                  card.cardNumber != null
                    ? `${cardPrefix}-${card.cardNumber}`
                    : null
                }
                disabled={!canEditCard || isPlaceholderPublicId(card.publicId)}
                variant="panel"
              />
            ))
          )}
        </DroppableDayCell>
      </div>
    </aside>
  );
}

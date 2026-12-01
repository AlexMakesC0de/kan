import type { ComponentProps } from "react";
import { format } from "date-fns";
import { twMerge } from "tailwind-merge";

import { useLocalisation } from "~/hooks/useLocalisation";
import { isPlaceholderPublicId } from "~/utils/helpers";
import {
  DraggableCalendarCard,
  DroppableDayCell,
} from "~/views/board/components/CalendarView";

type WeekCard = ComponentProps<typeof DraggableCalendarCard>["card"];

export function WeekView({
  days,
  cardHref,
  ticketNumber,
  canEditCard,
  canCreateCard,
  onDateClick,
}: {
  days: { date: Date; key: string; isToday: boolean; cards: WeekCard[] }[];
  cardHref: (cardPublicId: string) => string;
  ticketNumber: (card: WeekCard) => string | null;
  canEditCard: boolean;
  canCreateCard: boolean;
  onDateClick: (date: Date) => void;
}) {
  const { dateLocale } = useLocalisation();

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="grid grid-cols-7 gap-px border-b border-light-300 bg-light-300 text-xs font-semibold text-light-900 dark:border-dark-300 dark:bg-dark-300 dark:text-dark-900">
        {days.map((day) => (
          <div
            key={day.key}
            className="flex items-center justify-center gap-1.5 bg-light-100 py-2 dark:bg-dark-100"
          >
            <span>{format(day.date, "EEE", { locale: dateLocale })}</span>
            <time
              dateTime={day.key}
              className={twMerge(
                "flex size-6 items-center justify-center rounded-full text-light-950 dark:text-dark-950",
                day.isToday &&
                  "bg-light-1000 text-light-50 dark:bg-dark-1000 dark:text-dark-50",
              )}
            >
              {format(day.date, "d")}
            </time>
          </div>
        ))}
      </div>
      <div className="grid min-h-0 flex-1 grid-cols-7 gap-px bg-light-300 dark:bg-dark-300">
        {days.map((day) => (
          <div
            key={day.key}
            onClick={() => canCreateCard && onDateClick(day.date)}
            className={twMerge(
              "flex min-h-0 flex-col overflow-y-auto bg-light-50 px-2 py-1.5 dark:bg-dark-50",
              canCreateCard && "cursor-pointer",
            )}
          >
            <DroppableDayCell dayKey={day.key}>
              {day.cards.map((card) => (
                <DraggableCalendarCard
                  key={card.publicId}
                  card={card}
                  href={cardHref(card.publicId)}
                  ticketNumber={ticketNumber(card)}
                  disabled={
                    !canEditCard || isPlaceholderPublicId(card.publicId)
                  }
                />
              ))}
            </DroppableDayCell>
          </div>
        ))}
      </div>
    </div>
  );
}

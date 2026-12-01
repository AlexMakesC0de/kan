import type { ReactNode, PointerEvent as ReactPointerEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { t } from "@lingui/core/macro";
import {
  addDays,
  format,
  getDay,
  max as maxDate,
  min as minDate,
  startOfDay,
} from "date-fns";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  HiCheckCircle,
  HiChevronDown,
  HiChevronLeft,
  HiChevronRight,
  HiOutlineBars3BottomLeft,
} from "react-icons/hi2";
import { twMerge } from "tailwind-merge";

import type { ListStatus } from "@kan/shared/ext";
import { useGetBoardSchedule } from "@kan/api-client/ext-hooks";
import { resolveListStatus } from "@kan/shared/ext";

import type { Bar, CardDates, DragMode, TimelineZoom } from "./timeline";
import type { BoardCard } from "~/views/board/types";
import Avatar from "~/components/Avatar";
import Button from "~/components/Button";
import { useLocalisation } from "~/hooks/useLocalisation";
import { getAvatarUrl, isPlaceholderPublicId } from "~/utils/helpers";
import {
  cardBar,
  DAY_WIDTH,
  dayIndex,
  dragDates,
  parseZoom,
  placeBar,
  planWrites,
  timelineRange,
} from "./timeline";
import { useTimelineWrites } from "./useTimelineWrites";

type TimelineCard = Pick<
  BoardCard,
  "publicId" | "title" | "cardNumber" | "dueDate" | "members"
>;

interface TimelineViewProps {
  boardPublicId: string;
  lists: { publicId: string; name: string; cards: TimelineCard[] }[];
  totalCards: number;
  isLoading: boolean;
  storedStatuses: Record<string, ListStatus | undefined>;
  cardPrefix: string | null;
  getCardHref: (cardPublicId: string) => string;
  canEditCard: boolean;
  isLocked: boolean;
  upgradeUrl: string;
  weekStartsOn: 0 | 1 | 6;
}

const LEFT_WIDTH = 288;
const ROW_HEIGHT = 36;
const HEADER_HEIGHT = 48;
const DRAG_THRESHOLD = 4;

interface Drag {
  cardPublicId: string;
  mode: DragMode;
  originX: number;
  delta: number;
  moved: boolean;
}

interface Row {
  card: TimelineCard;
  dates: CardDates;
  bar: Bar | null;
  done: boolean;
  late: boolean;
}

const collapsedKey = (boardPublicId: string) =>
  `kan-ext-timeline-collapsed-${boardPublicId}`;

function readCollapsed(boardPublicId: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem(collapsedKey(boardPublicId)) ?? "[]",
    );
    return Array.isArray(value)
      ? value.filter((v) => typeof v === "string")
      : [];
  } catch {
    return [];
  }
}

export function TimelineView({
  boardPublicId,
  lists,
  totalCards,
  isLoading,
  storedStatuses,
  cardPrefix,
  getCardHref,
  canEditCard,
  isLocked,
  upgradeUrl,
  weekStartsOn,
}: TimelineViewProps) {
  const router = useRouter();
  const { dateLocale } = useLocalisation();
  const zoom = parseZoom(router.query.zoom);
  const dayWidth = DAY_WIDTH[zoom];
  const setZoom = (next: TimelineZoom) =>
    void router.replace(
      { pathname: router.pathname, query: { ...router.query, zoom: next } },
      undefined,
      { shallow: true },
    );

  const schedule = useGetBoardSchedule(boardPublicId, {
    query: {
      enabled: !!boardPublicId && !isLocked,
      select: (res) =>
        new Map(
          res.data.items.map((item) => [
            item.cardPublicId,
            new Date(item.startDate),
          ]),
        ),
    },
  });

  const writes = useTimelineWrites(boardPublicId);
  const pending = writes.isPending ? writes.variables : undefined;
  const [drag, setDrag] = useState<Drag | null>(null);
  const [collapsed, setCollapsed] = useState<string[]>(() =>
    readCollapsed(boardPublicId),
  );
  const toggleList = (listPublicId: string) => {
    const next = collapsed.includes(listPublicId)
      ? collapsed.filter((id) => id !== listPublicId)
      : [...collapsed, listPublicId];
    setCollapsed(next);
    localStorage.setItem(collapsedKey(boardPublicId), JSON.stringify(next));
  };

  // Stable for the session; a new day needs a reload, as on the calendar.
  const [today] = useState(() => startOfDay(new Date()));

  const groups = useMemo(
    () =>
      lists.map((list) => {
        const { status } = resolveListStatus(
          list.name,
          storedStatuses[list.publicId],
        );
        const done = status === "done";
        const rows: Row[] = list.cards.map((card) => {
          let dates: CardDates = {
            start: schedule.data?.get(card.publicId) ?? null,
            due: card.dueDate ? new Date(card.dueDate) : null,
          };
          if (pending?.cardPublicId === card.publicId) dates = pending.next;
          if (drag?.cardPublicId === card.publicId)
            dates = dragDates(dates, drag.mode, drag.delta);
          return {
            card,
            dates,
            bar: cardBar(dates),
            done,
            late: !done && !!dates.due && dates.due < today,
          };
        });
        const bars = rows.flatMap((row) => (row.bar ? [row.bar] : []));
        const summary: Bar | null = bars.length
          ? {
              first: minDate(bars.map((bar) => bar.first)),
              last: maxDate(bars.map((bar) => bar.last)),
              inverted: false,
            }
          : null;
        return { list, rows, summary };
      }),
    [lists, storedStatuses, schedule.data, pending, drag, today],
  );

  // The range ignores the live drag so the grid does not shift under the pointer.
  const range = useMemo(
    () =>
      timelineRange(
        lists.flatMap((list) =>
          list.cards.flatMap((card) => {
            const bar = cardBar({
              start: schedule.data?.get(card.publicId) ?? null,
              due: card.dueDate ? new Date(card.dueDate) : null,
            });
            return bar ? [bar] : [];
          }),
        ),
        today,
      ),
    [lists, schedule.data, today],
  );
  const chartWidth = range.days * dayWidth;
  const todayLeft = dayIndex(today, range) * dayWidth;

  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollToToday = () => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollLeft = Math.max(0, todayLeft - (el.clientWidth - LEFT_WIDTH) / 3);
  };
  const scrollByScreen = (direction: 1 | -1) => {
    const el = scrollRef.current;
    if (!el) return;
    el.scrollBy({
      left: direction * (el.clientWidth - LEFT_WIDTH),
      behavior: "smooth",
    });
  };
  const ready = !isLoading && !isLocked;
  useEffect(() => {
    if (ready) scrollToToday();
    // Re-centre when the zoom or range changes, not on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, zoom, range.start.getTime()]);

  const canEdit = canEditCard && !isLocked && !schedule.isError;

  const openCard = (cardPublicId: string) =>
    void router.push(getCardHref(cardPublicId));

  const startDrag =
    (row: Row, mode: DragMode) => (event: ReactPointerEvent<HTMLElement>) => {
      if (event.button !== 0) return;
      event.stopPropagation();
      if (!canEdit || isPlaceholderPublicId(row.card.publicId)) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      setDrag({
        cardPublicId: row.card.publicId,
        mode,
        originX: event.clientX,
        delta: 0,
        moved: false,
      });
    };

  const moveDrag = (event: ReactPointerEvent<HTMLElement>) => {
    if (!drag) return;
    const dx = event.clientX - drag.originX;
    const delta = Math.round(dx / dayWidth);
    const moved = drag.moved || Math.abs(dx) > DRAG_THRESHOLD;
    if (delta !== drag.delta || moved !== drag.moved)
      setDrag({ ...drag, delta, moved });
  };

  const endDrag = (row: Row) => () => {
    const current = drag;
    setDrag(null);
    if (!current) return;
    if (!current.moved) return openCard(row.card.publicId);
    if (current.delta === 0) return;
    const before = baseDates(row.card);
    const next = dragDates(before, current.mode, current.delta);
    const plan = planWrites(before, next);
    if (plan.length)
      writes.mutate({ cardPublicId: row.card.publicId, writes: plan, next });
  };

  const baseDates = (card: TimelineCard): CardDates => ({
    start: schedule.data?.get(card.publicId) ?? null,
    due: card.dueDate ? new Date(card.dueDate) : null,
  });

  const setDueFromTrack = (
    row: Row,
    event: React.MouseEvent<HTMLDivElement>,
  ) => {
    if (!canEdit || row.bar || isPlaceholderPublicId(row.card.publicId)) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const index = Math.floor((event.clientX - rect.left) / dayWidth);
    const due = startOfDay(addDays(range.start, index));
    writes.mutate({
      cardPublicId: row.card.publicId,
      writes: [{ field: "due", value: due, previous: null }],
      next: { start: null, due },
    });
  };

  if (isLoading)
    return (
      <Frame>
        <div className="space-y-2" aria-busy="true">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="h-8 animate-pulse rounded bg-light-200 dark:bg-dark-100"
            />
          ))}
        </div>
      </Frame>
    );

  if (isLocked)
    return (
      <Frame>
        <div className="flex h-full items-start justify-center pt-16">
          <div className="w-full max-w-88 rounded-xl border border-light-600 bg-light-50 p-7 text-center shadow-lg dark:border-dark-600 dark:bg-dark-50">
            <div className="mx-auto mb-4 flex h-10 w-10 items-center justify-center rounded-xl border border-light-300 bg-light-200 text-light-1000 dark:border-dark-600 dark:bg-dark-200 dark:text-dark-1000">
              <HiOutlineBars3BottomLeft className="h-4 w-4" />
            </div>
            <h3 className="mb-2 text-base font-bold text-light-1000 dark:text-dark-1000">
              {t`Plan your work over time`}
            </h3>
            <p className="mb-5 text-sm leading-relaxed text-light-900 dark:text-dark-900">
              {t`See every card from start to due date and drag to reschedule. Available on paid plans.`}
            </p>
            <Button href={upgradeUrl} fullWidth>
              {t`Upgrade`}
            </Button>
          </div>
        </div>
      </Frame>
    );

  const visibleCards = lists.reduce((n, list) => n + list.cards.length, 0);
  if (visibleCards === 0)
    return (
      <Frame>
        <p className="py-16 text-center text-sm text-light-900 dark:text-dark-900">
          {totalCards === 0 ? t`No cards yet` : t`No cards match`}
        </p>
      </Frame>
    );

  const days = Array.from({ length: range.days }, (_, i) =>
    addDays(range.start, i),
  );
  const months: { key: string; label: string; days: number }[] = [];
  for (const day of days) {
    const key = format(day, "yyyy-MM");
    const last = months.at(-1);
    if (last?.key === key) last.days++;
    else
      months.push({
        key,
        label: format(day, "MMMM yyyy", { locale: dateLocale }),
        days: 1,
      });
  }

  return (
    <Frame>
      <p className="py-16 text-center text-sm text-light-900 lg:hidden dark:text-dark-900">
        {t`The timeline needs a wider screen. Use the Board or Calendar view here.`}
      </p>
      <div className="hidden h-full flex-col lg:flex">
        <div className="mb-3 flex items-center gap-2">
          <div
            role="group"
            aria-label={t`Zoom`}
            className="flex rounded-md border border-light-300 p-0.5 dark:border-dark-300"
          >
            {(["week", "month"] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={zoom === value}
                onClick={() => setZoom(value)}
                className={twMerge(
                  "rounded px-2.5 py-1 text-xs text-light-900 dark:text-dark-900",
                  zoom === value &&
                    "bg-light-200 font-medium text-light-1000 dark:bg-dark-200 dark:text-dark-1000",
                )}
              >
                {value === "week" ? t`Weeks` : t`Months`}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={scrollToToday}
            className="rounded-md border border-light-300 px-2.5 py-1.5 text-xs text-light-1000 hover:bg-light-200 dark:border-dark-300 dark:text-dark-1000 dark:hover:bg-dark-200"
          >
            {t`Go to today`}
          </button>
          <div className="flex">
            <IconButton label={t`Earlier`} onClick={() => scrollByScreen(-1)}>
              <HiChevronLeft className="h-4 w-4" />
            </IconButton>
            <IconButton label={t`Later`} onClick={() => scrollByScreen(1)}>
              <HiChevronRight className="h-4 w-4" />
            </IconButton>
          </div>
        </div>

        <div className="relative min-h-0 flex-1">
          <div
            ref={scrollRef}
            className="h-full overflow-auto rounded-lg border border-light-300 bg-light-50 dark:border-dark-300 dark:bg-dark-50"
          >
            <div
              className="relative"
              style={{ width: LEFT_WIDTH + chartWidth }}
            >
              <div
                className="sticky top-0 z-20 flex border-b border-light-300 bg-light-50 dark:border-dark-300 dark:bg-dark-50"
                style={{ height: HEADER_HEIGHT }}
              >
                <div
                  className="sticky left-0 z-10 flex flex-none items-end border-r border-light-300 bg-light-50 px-3 pb-1.5 text-xs font-medium text-light-900 dark:border-dark-300 dark:bg-dark-50 dark:text-dark-900"
                  style={{ width: LEFT_WIDTH }}
                >
                  {t`Card`}
                </div>
                <div className="relative" style={{ width: chartWidth }}>
                  <div className="flex h-6">
                    {months.map((month) => (
                      <div
                        key={month.key}
                        className="flex-none overflow-clip border-l border-light-300 text-xs leading-6 font-medium text-light-1000 dark:border-dark-300 dark:text-dark-1000"
                        style={{ width: month.days * dayWidth }}
                      >
                        <span
                          className="sticky inline-block px-2 whitespace-nowrap"
                          style={{ left: LEFT_WIDTH }}
                        >
                          {month.label}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="flex h-6">
                    {days.map((day) => {
                      const label =
                        zoom === "week" || getDay(day) === weekStartsOn;
                      return (
                        <div
                          key={day.getTime()}
                          className={twMerge(
                            "flex-none text-center text-[10px] leading-6 text-light-900 dark:text-dark-900",
                            day.getTime() === today.getTime() &&
                              "font-bold text-blue-600 dark:text-blue-400",
                          )}
                          style={{ width: dayWidth }}
                        >
                          {label ? format(day, "d") : ""}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="relative">
                <div
                  className="pointer-events-none absolute top-0 bottom-0"
                  style={{ left: LEFT_WIDTH, width: chartWidth }}
                  aria-hidden="true"
                >
                  {days.map((day, i) =>
                    getDay(day) === 0 || getDay(day) === 6 ? (
                      <div
                        key={i}
                        className="absolute top-0 bottom-0 bg-light-200/60 dark:bg-dark-100/60"
                        style={{ left: i * dayWidth, width: dayWidth }}
                      />
                    ) : null,
                  )}
                  <div
                    className="absolute top-0 bottom-0 w-px bg-blue-500"
                    style={{ left: todayLeft + dayWidth / 2 }}
                  />
                </div>

                {groups.map(({ list, rows, summary }) => {
                  const isCollapsed = collapsed.includes(list.publicId);
                  return (
                    <div key={list.publicId}>
                      <div
                        className="relative flex border-b border-light-200 dark:border-dark-200"
                        style={{ height: ROW_HEIGHT }}
                      >
                        <button
                          type="button"
                          onClick={() => toggleList(list.publicId)}
                          aria-expanded={!isCollapsed}
                          className="sticky left-0 z-10 flex flex-none items-center gap-1.5 border-r border-light-300 bg-light-100 px-2 text-left text-sm font-semibold text-light-1000 dark:border-dark-300 dark:bg-dark-100 dark:text-dark-1000"
                          style={{ width: LEFT_WIDTH }}
                        >
                          <HiChevronDown
                            className={twMerge(
                              "h-4 w-4 flex-none transition-transform",
                              isCollapsed && "-rotate-90",
                            )}
                            aria-hidden="true"
                          />
                          <span className="truncate">{list.name}</span>
                          <span className="text-xs font-normal text-light-900 dark:text-dark-900">
                            {rows.length}
                          </span>
                        </button>
                        <div className="relative" style={{ width: chartWidth }}>
                          {summary && (
                            <BarShape
                              bar={summary}
                              range={range}
                              dayWidth={dayWidth}
                              className="top-3 h-2.5 bg-light-600 dark:bg-dark-600"
                            />
                          )}
                        </div>
                      </div>
                      {!isCollapsed &&
                        rows.map((row) => (
                          <div
                            key={row.card.publicId}
                            className="relative flex border-b border-light-200 dark:border-dark-200"
                            style={{ height: ROW_HEIGHT }}
                          >
                            <div
                              className="sticky left-0 z-10 flex flex-none items-center gap-2 border-r border-light-300 bg-light-50 px-3 dark:border-dark-300 dark:bg-dark-50"
                              style={{ width: LEFT_WIDTH }}
                            >
                              {cardPrefix && row.card.cardNumber != null && (
                                <span className="flex-none text-xs text-light-900 dark:text-dark-900">
                                  {`${cardPrefix}-${row.card.cardNumber}`}
                                </span>
                              )}
                              {row.done && (
                                <HiCheckCircle
                                  className="h-3.5 w-3.5 flex-none text-green-600 dark:text-green-500"
                                  aria-label={t`Done`}
                                />
                              )}
                              <Link
                                href={getCardHref(row.card.publicId)}
                                className={twMerge(
                                  "min-w-0 flex-1 truncate text-sm text-light-1000 hover:underline dark:text-dark-1000",
                                  row.done &&
                                    "text-light-900 line-through dark:text-dark-900",
                                )}
                              >
                                {row.card.title}
                              </Link>
                              <span className="flex flex-none -space-x-1">
                                {row.card.members.slice(0, 2).map((member) => (
                                  <Avatar
                                    key={member.publicId}
                                    size="xs"
                                    name={member.user?.name ?? ""}
                                    email={member.user?.email ?? member.email}
                                    imageUrl={
                                      member.user?.image
                                        ? getAvatarUrl(member.user.image)
                                        : undefined
                                    }
                                  />
                                ))}
                                {row.card.members.length > 2 && (
                                  <span className="pl-1.5 text-[10px] text-light-900 dark:text-dark-900">
                                    {`+${row.card.members.length - 2}`}
                                  </span>
                                )}
                              </span>
                            </div>
                            <div
                              className={twMerge(
                                "relative",
                                canEdit && !row.bar && "cursor-copy",
                              )}
                              style={{ width: chartWidth }}
                              onClick={(event) => setDueFromTrack(row, event)}
                              title={
                                canEdit && !row.bar
                                  ? t`Click a day to set the due date`
                                  : undefined
                              }
                            >
                              {row.bar && (
                                <CardBar
                                  row={row}
                                  range={range}
                                  dayWidth={dayWidth}
                                  canEdit={canEdit}
                                  dragging={
                                    drag?.cardPublicId === row.card.publicId
                                  }
                                  onStart={startDrag}
                                  onMove={moveDrag}
                                  onEnd={endDrag(row)}
                                  onOpen={() => openCard(row.card.publicId)}
                                />
                              )}
                            </div>
                          </div>
                        ))}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {schedule.isError && (
            <div
              className="absolute inset-y-px right-px z-30 flex items-center justify-center rounded-r-lg bg-light-50/90 dark:bg-dark-50/90"
              style={{ left: LEFT_WIDTH + 1 }}
            >
              <div className="text-center">
                <p className="mb-3 text-sm text-light-1000 dark:text-dark-1000">
                  {t`Unable to load start dates`}
                </p>
                <Button
                  variant="secondary"
                  onClick={() => void schedule.refetch()}
                >
                  {t`Try again`}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </Frame>
  );
}

function CardBar({
  row,
  range,
  dayWidth,
  canEdit,
  dragging,
  onStart,
  onMove,
  onEnd,
  onOpen,
}: {
  row: Row;
  range: { start: Date; days: number };
  dayWidth: number;
  canEdit: boolean;
  dragging: boolean;
  onStart: (
    row: Row,
    mode: DragMode,
  ) => (event: ReactPointerEvent<HTMLElement>) => void;
  onMove: (event: ReactPointerEvent<HTMLElement>) => void;
  onEnd: () => void;
  onOpen: () => void;
}) {
  if (!row.bar) return null;
  const fits = placeBar(row.bar, range).length * dayWidth >= 96;
  // Handles sit inside the bar, so stop each event at the element that captured it.
  const handle = (mode: DragMode) => ({
    onPointerDown: onStart(row, mode),
    onPointerMove: (event: ReactPointerEvent<HTMLElement>) => {
      event.stopPropagation();
      onMove(event);
    },
    onPointerUp: (event: ReactPointerEvent<HTMLElement>) => {
      event.stopPropagation();
      onEnd();
    },
  });
  const color = row.done
    ? "bg-light-500 text-light-1000 dark:bg-dark-500 dark:text-dark-1000"
    : row.late
      ? "bg-red-500 text-white dark:bg-red-600"
      : "bg-blue-500 text-white dark:bg-blue-600";
  return (
    <BarShape
      bar={row.bar}
      range={range}
      dayWidth={dayWidth}
      className={twMerge(
        "top-1.5 h-6 rounded text-[11px] leading-6 shadow-sm",
        color,
        canEdit ? "cursor-grab" : "cursor-pointer",
        dragging && "cursor-grabbing opacity-90 ring-2 ring-blue-300",
      )}
      role="link"
      tabIndex={0}
      ariaLabel={row.card.title}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen();
        }
      }}
      onClick={(event) => event.stopPropagation()}
      {...handle("move")}
    >
      {fits ? (
        <span className="pointer-events-none block truncate px-2">
          {row.card.title}
        </span>
      ) : (
        <span className="pointer-events-none absolute top-0 left-full ml-1.5 whitespace-nowrap text-light-1000 dark:text-dark-1000">
          {row.card.title}
        </span>
      )}
      {canEdit && (
        <>
          <span
            className="absolute inset-y-0 left-0 w-2 cursor-ew-resize rounded-l hover:bg-black/20"
            aria-hidden="true"
            {...handle("start")}
          />
          <span
            className="absolute inset-y-0 right-0 w-2 cursor-ew-resize rounded-r hover:bg-black/20"
            aria-hidden="true"
            {...handle("end")}
          />
        </>
      )}
    </BarShape>
  );
}

function BarShape({
  bar,
  range,
  dayWidth,
  className,
  children,
  ariaLabel,
  ...rest
}: {
  bar: Bar;
  range: { start: Date; days: number };
  dayWidth: number;
  className: string;
  children?: ReactNode;
  ariaLabel?: string;
} & Omit<React.HTMLAttributes<HTMLDivElement>, "className">) {
  const place = placeBar(bar, range);
  return (
    <div
      {...rest}
      aria-label={ariaLabel}
      className={twMerge("absolute select-none", className)}
      style={{
        left: place.offset * dayWidth + 1,
        width: Math.max(place.length * dayWidth - 2, 6),
      }}
    >
      {place.clippedStart && (
        <HiChevronLeft
          className="pointer-events-none absolute top-1/2 left-0 h-3 w-3 -translate-y-1/2 opacity-80"
          aria-hidden="true"
        />
      )}
      {children}
      {place.clippedEnd && (
        <HiChevronRight
          className="pointer-events-none absolute top-1/2 right-0 h-3 w-3 -translate-y-1/2 opacity-80"
          aria-hidden="true"
        />
      )}
    </div>
  );
}

function IconButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="rounded-md p-1.5 text-light-900 hover:bg-light-200 dark:text-dark-900 dark:hover:bg-dark-200"
    >
      {children}
    </button>
  );
}

function Frame({ children }: { children: ReactNode }) {
  return (
    <div className="relative z-0 h-full overflow-hidden px-5 pb-6 md:px-8">
      {children}
    </div>
  );
}

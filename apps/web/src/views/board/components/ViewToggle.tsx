import type { IconType } from "react-icons";
import { t } from "@lingui/core/macro";
import {
  HiCalendarDays,
  HiOutlineBars3BottomLeft,
  HiOutlineChartPie,
  HiOutlineSquares2X2,
  HiOutlineTableCells,
  HiOutlineTrophy,
  HiOutlineUserGroup,
} from "react-icons/hi2";
import { twMerge } from "tailwind-merge";

export type BoardView =
  "grid" | "board" | "calendar" | "timeline" | "people" | "goals" | "charts";

interface ViewToggleProps {
  view: BoardView;
  onChange: (view: BoardView) => void;
  views: BoardView[];
  compact?: boolean;
}

const TAB_ICONS: Record<BoardView, IconType> = {
  grid: HiOutlineTableCells,
  board: HiOutlineSquares2X2,
  calendar: HiCalendarDays,
  timeline: HiOutlineBars3BottomLeft,
  people: HiOutlineUserGroup,
  goals: HiOutlineTrophy,
  charts: HiOutlineChartPie,
};

const tabLabel = (view: BoardView) =>
  ({
    grid: t`Grid`,
    board: t`Board`,
    calendar: t`Calendar`,
    timeline: t`Timeline`,
    people: t`People`,
    goals: t`Goals`,
    charts: t`Charts`,
  })[view];

const ViewToggle = ({
  view,
  onChange,
  views,
  compact = false,
}: ViewToggleProps) => {
  const baseButtonClasses =
    "flex items-center gap-1.5 rounded-[5px] px-2.5 py-1.5 text-xs font-semibold transition-colors sm:px-3";
  const activeClasses =
    "bg-light-200 text-light-1000 dark:bg-dark-300 dark:text-dark-1000";
  const inactiveClasses =
    "text-light-900 hover:text-light-1000 dark:text-dark-900 dark:hover:text-dark-1000";

  return (
    <div
      role="tablist"
      className="flex items-center gap-0.5 rounded-md border border-light-600 bg-light-50 p-0.5 dark:border-dark-600 dark:bg-dark-50"
    >
      {views.map((v) => {
        const Icon = TAB_ICONS[v];
        return (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={view === v}
            aria-label={tabLabel(v)}
            title={tabLabel(v)}
            onClick={() => onChange(v)}
            className={twMerge(
              baseButtonClasses,
              view === v ? activeClasses : inactiveClasses,
            )}
          >
            <Icon className="h-4 w-4" />
            {!compact && <span>{tabLabel(v)}</span>}
          </button>
        );
      })}
    </div>
  );
};

export default ViewToggle;

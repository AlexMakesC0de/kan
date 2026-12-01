import { useRouter } from "next/router";
import { useMemo } from "react";

import type { BoardView } from "~/views/board/components/ViewToggle";
import type { BoardList } from "~/views/board/types";
import { useBoardSearchQuery } from "./BoardSearch";
import { filterListsBySearch, parseBoardView } from "./boardView";

export function useExtBoardView(
  boardData:
    | {
        isArchived: boolean;
        lists: BoardList[];
        workspace: { cardPrefix: string | null };
      }
    | undefined,
  isTemplate: boolean,
) {
  const router = useRouter();
  const isArchived = boardData?.isArchived ?? false;
  const view = parseBoardView(router.query.view, { isTemplate, isArchived });
  const availableViews: BoardView[] = isArchived
    ? ["board", "calendar"]
    : ["board", "calendar", "charts"];

  const setView = (nextView: BoardView) => {
    const nextQuery = { ...router.query };
    if (nextView === "board") delete nextQuery.view;
    else nextQuery.view = nextView;
    void router.push({ pathname: router.pathname, query: nextQuery });
  };

  const searchQuery = useBoardSearchQuery();
  const lists = boardData?.lists;
  const cardPrefix = boardData?.workspace.cardPrefix ?? null;
  const visibleLists = useMemo(
    () => filterListsBySearch(lists ?? [], searchQuery, cardPrefix),
    [lists, searchQuery, cardPrefix],
  );

  return {
    view,
    availableViews,
    setView,
    searchActive: searchQuery.trim().length > 0,
    visibleLists,
  };
}

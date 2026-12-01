import { useRouter } from "next/router";
import { useEffect, useMemo } from "react";

import type { ListStatus } from "@kan/shared/ext";
import { useGetListStatuses } from "@kan/api-client/ext-hooks";

import type { BoardView } from "~/views/board/components/ViewToggle";
import type { BoardList } from "~/views/board/types";
import { useBoardSearchQuery } from "./BoardSearch";
import { filterListsBySearch, parseBoardView } from "./boardView";

export function useExtBoardView(
  boardPublicId: string,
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
    ? ["grid", "board", "calendar", "timeline", "people", "goals"]
    : ["grid", "board", "calendar", "timeline", "people", "goals", "charts"];

  const setView = (nextView: BoardView) => {
    const nextQuery = { ...router.query };
    if (nextView === "board") delete nextQuery.view;
    else nextQuery.view = nextView;
    delete nextQuery.sort;
    delete nextQuery.dir;
    delete nextQuery.zoom;
    void router.push({ pathname: router.pathname, query: nextQuery });
  };

  const searchQuery = useBoardSearchQuery();
  const lists = boardData?.lists;
  const cardPrefix = boardData?.workspace.cardPrefix ?? null;
  const visibleLists = useMemo(
    () => filterListsBySearch(lists ?? [], searchQuery, cardPrefix),
    [lists, searchQuery, cardPrefix],
  );

  // The list-statuses endpoint 404s for templates, so only regular boards ask.
  const needsStatuses =
    view === "grid" ||
    view === "calendar" ||
    view === "timeline" ||
    view === "people";
  const statusQuery = useGetListStatuses(boardPublicId, {
    query: {
      enabled: !!boardData && !isTemplate && needsStatuses,
      select: (res) => res.data,
    },
  });
  const statusItems =
    statusQuery.data && "items" in statusQuery.data
      ? statusQuery.data.items
      : undefined;
  const storedStatuses = useMemo(() => {
    const map: Record<string, ListStatus | undefined> = {};
    statusItems?.forEach((item) => {
      if (!item.isDefault) map[item.publicId] = item.status;
    });
    return map;
  }, [statusItems]);

  const listIdsKey = lists?.map((list) => list.publicId).join(",") ?? "";
  const { refetch } = statusQuery;
  useEffect(() => {
    if (listIdsKey && !isTemplate && needsStatuses) void refetch();
  }, [listIdsKey, isTemplate, needsStatuses, refetch]);

  return {
    view,
    availableViews,
    setView,
    searchActive: searchQuery.trim().length > 0,
    visibleLists,
    storedStatuses,
    statusesLoading: needsStatuses && statusQuery.isPending,
  };
}

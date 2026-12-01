import type { SearchableCard } from "./search";
import type { BoardView } from "~/views/board/components/ViewToggle";
import { matchesCardSearch } from "./search";

const AVAILABLE_VIEWS: readonly BoardView[] = [
  "grid",
  "board",
  "calendar",
  "timeline",
  "people",
  "goals",
  "charts",
];

export function parseBoardView(
  value: string | string[] | undefined,
  opts: { isTemplate: boolean; isArchived: boolean },
): BoardView {
  if (opts.isTemplate || typeof value !== "string") return "board";
  const view = AVAILABLE_VIEWS.find((v) => v === value) ?? "board";
  if (view === "charts" && opts.isArchived) return "board";
  return view;
}

export function filterListsBySearch<
  C extends SearchableCard,
  L extends { cards: C[] },
>(lists: L[], query: string, cardPrefix: string | null): L[] {
  if (!query.trim()) return lists;
  return lists.map((list) => ({
    ...list,
    cards: list.cards.filter((card) =>
      matchesCardSearch(card, query, cardPrefix),
    ),
  }));
}

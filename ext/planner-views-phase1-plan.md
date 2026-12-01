# Phase 1: Board view tabs and search, implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or
> superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The board page gets Lists / Calendar / Charts tabs (Grid arrives in phase 2) and a search box that filters
the Lists and Calendar views.

**Architecture:** Logic lives in `apps/web/src/views/ext-board/` (a pure search matcher, a pure list filter, a view
parser, a search box and a Charts view). Kan's board page gets a handful of small edits that call into it. The Charts
tab reuses the reports panels, extracted from the reports dashboard into one component.

**Tech Stack:** Next.js pages router, React 19, TanStack Query v5 via `@kan/api-client/ext-hooks`, Tailwind, Lingui,
vitest.

**Spec:** `ext/planner-views-spec.md` (Shared rules, Phase 1).

## Global Constraints

- New code lives in `apps/web/src/views/ext-board/`. Upstream files edited in this phase:
  `views/board/components/ViewToggle.tsx`, `views/board/index.tsx`, and the extension-owned
  `views/ext-reports/dashboard.tsx`.
- Every new user-facing string uses Lingui `t`.
- Templates show the Lists view only.
- The existing tab label stays "Lists" (no change to existing translation strings).
- No `console.log`; no `any`.
- Branch `feat/planner-view-tabs` from `origin/main`. Never commit to `main`. No AI attribution in commits or PRs.
- Before switching branches in `the repo folder`, ask the user: they may be running the
  app from that folder.

---

### Task 0: Branch and spec commit

**Files:** `ext/planner-views-spec.md`, `ext/planner-views-phase1-plan.md` (both exist, untracked).

- [ ] **Step 1: Ask the user before switching branches.** The switch brings in upstream's translations commit only
  (`git diff --stat HEAD origin/main`).
- [ ] **Step 2: Create the branch**

```bash
cd path/to/kan
git fetch origin
git switch -c feat/planner-view-tabs origin/main
```

Expected: `Switched to a new branch 'feat/planner-view-tabs'`; the two untracked `ext/` files remain.

- [ ] **Step 3: Commit the spec and plan**

```bash
git add ext/planner-views-spec.md ext/planner-views-phase1-plan.md
git commit -m "docs: add Planner-style views spec and phase 1 plan"
```

---

### Task 1: Search matcher

**Files:**
- Create: `apps/web/src/views/ext-board/search.ts`
- Test: `apps/web/src/views/ext-board/search.test.ts`

**Interfaces:**
- Produces: `matchesCardSearch(card: SearchableCard, query: string, cardPrefix: string | null): boolean` and
  `type SearchableCard = { title: string; cardNumber: number | null; labels: { name: string }[] }`.

- [ ] **Step 1: Write the failing test**

```ts
import { describe, expect, it } from "vitest";

import { matchesCardSearch } from "./search";

const card = {
  title: "Fix login timeout on booking portal",
  cardNumber: 4,
  labels: [{ name: "High" }, { name: "Backend" }],
};

describe("matchesCardSearch", () => {
  it("matches everything for an empty or blank query", () => {
    expect(matchesCardSearch(card, "", "RT")).toBe(true);
    expect(matchesCardSearch(card, "   ", "RT")).toBe(true);
  });

  it("matches title substrings case-insensitively", () => {
    expect(matchesCardSearch(card, "LOGIN time", "RT")).toBe(true);
    expect(matchesCardSearch(card, "invoice", "RT")).toBe(false);
  });

  it("matches the card number as shown", () => {
    expect(matchesCardSearch(card, "rt-4", "RT")).toBe(true);
    expect(matchesCardSearch(card, "RT-5", "RT")).toBe(false);
  });

  it("does not match a number when the workspace has no prefix", () => {
    expect(matchesCardSearch(card, "-4", null)).toBe(false);
  });

  it("matches label names", () => {
    expect(matchesCardSearch(card, "backend", "RT")).toBe(true);
  });

  it("ignores surrounding whitespace in the query", () => {
    expect(matchesCardSearch(card, "  portal ", "RT")).toBe(true);
  });
});
```

- [ ] **Step 2: Run it and confirm it fails**

Run: `cd apps/web && pnpm vitest run src/views/ext-board/search.test.ts`
Expected: FAIL, cannot resolve `./search`.

- [ ] **Step 3: Implement**

```ts
export interface SearchableCard {
  title: string;
  cardNumber: number | null;
  labels: { name: string }[];
}

export function matchesCardSearch(
  card: SearchableCard,
  query: string,
  cardPrefix: string | null,
): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  if (card.title.toLowerCase().includes(needle)) return true;
  if (
    cardPrefix &&
    card.cardNumber !== null &&
    `${cardPrefix}-${card.cardNumber}`.toLowerCase().includes(needle)
  )
    return true;
  return card.labels.some((label) => label.name.toLowerCase().includes(needle));
}
```

- [ ] **Step 4: Run it and confirm it passes**

Run: `cd apps/web && pnpm vitest run src/views/ext-board/search.test.ts`
Expected: 6 passed.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/views/ext-board/search.ts apps/web/src/views/ext-board/search.test.ts
git commit -m "feat(web): add board card search matcher"
```

---

### Task 2: View parsing and list filtering

**Files:**
- Create: `apps/web/src/views/ext-board/boardView.ts`
- Test: `apps/web/src/views/ext-board/boardView.test.ts`
- Modify: `apps/web/src/views/board/components/ViewToggle.tsx:5` (type only in this task)

**Interfaces:**
- Consumes: `matchesCardSearch`, `SearchableCard` from Task 1.
- Produces:
  - `BoardView` in `ViewToggle.tsx` becomes `"grid" | "board" | "calendar" | "charts"`.
  - `parseBoardView(value: string | string[] | undefined, opts: { isTemplate: boolean; isArchived: boolean }): BoardView`
  - `filterListsBySearch<L extends { cards: C[] }, C extends SearchableCard>(lists: L[], query: string, cardPrefix: string | null): L[]`
    (returns the same array reference when the query is blank).

- [ ] **Step 1: Widen the type** in `ViewToggle.tsx`:

```ts
export type BoardView = "grid" | "board" | "calendar" | "charts";
```

- [ ] **Step 2: Write the failing test**

```ts
import { describe, expect, it } from "vitest";

import { filterListsBySearch, parseBoardView } from "./boardView";

const open = { isTemplate: false, isArchived: false };

describe("parseBoardView", () => {
  it("defaults to the board view", () => {
    expect(parseBoardView(undefined, open)).toBe("board");
    expect(parseBoardView("nonsense", open)).toBe("board");
    expect(parseBoardView(["calendar"], open)).toBe("board");
  });

  it("accepts calendar and charts", () => {
    expect(parseBoardView("calendar", open)).toBe("calendar");
    expect(parseBoardView("charts", open)).toBe("charts");
  });

  it("does not offer grid until phase 2", () => {
    expect(parseBoardView("grid", open)).toBe("board");
  });

  it("forces the board view on templates", () => {
    expect(parseBoardView("calendar", { ...open, isTemplate: true })).toBe("board");
  });

  it("hides charts on archived boards", () => {
    expect(parseBoardView("charts", { ...open, isArchived: true })).toBe("board");
    expect(parseBoardView("calendar", { ...open, isArchived: true })).toBe("calendar");
  });
});

describe("filterListsBySearch", () => {
  const lists = [
    {
      publicId: "l1",
      cards: [
        { title: "Alpha", cardNumber: 1, labels: [] },
        { title: "Beta", cardNumber: 2, labels: [{ name: "Urgent" }] },
      ],
    },
    { publicId: "l2", cards: [{ title: "Gamma", cardNumber: 3, labels: [] }] },
  ];

  it("returns the same reference for a blank query", () => {
    expect(filterListsBySearch(lists, " ", "RT")).toBe(lists);
  });

  it("keeps every list and only matching cards", () => {
    const result = filterListsBySearch(lists, "urgent", "RT");
    expect(result.map((l) => l.publicId)).toEqual(["l1", "l2"]);
    expect(result[0]?.cards.map((c) => c.title)).toEqual(["Beta"]);
    expect(result[1]?.cards).toEqual([]);
  });
});
```

- [ ] **Step 3: Run it and confirm it fails**

Run: `cd apps/web && pnpm vitest run src/views/ext-board/boardView.test.ts`
Expected: FAIL, cannot resolve `./boardView`.

- [ ] **Step 4: Implement**

```ts
import type { BoardView } from "~/views/board/components/ViewToggle";
import type { SearchableCard } from "./search";
import { matchesCardSearch } from "./search";

// Grid joins this list in phase 2.
const AVAILABLE_VIEWS: readonly BoardView[] = ["board", "calendar", "charts"];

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
```

- [ ] **Step 5: Run it and confirm it passes**

Run: `cd apps/web && pnpm vitest run src/views/ext-board/boardView.test.ts`
Expected: 7 passed.

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/views/ext-board/boardView.ts apps/web/src/views/ext-board/boardView.test.ts apps/web/src/views/board/components/ViewToggle.tsx
git commit -m "feat(web): parse board views and filter lists by search"
```

---

### Task 3: View tabs

**Files:**
- Modify: `apps/web/src/views/board/components/ViewToggle.tsx` (whole component)

**Interfaces:**
- Consumes: `BoardView` from Task 2.
- Produces: `ViewToggle` props `{ view: BoardView; onChange: (view: BoardView) => void; views: BoardView[] }`.
  The caller decides which tabs show (templates: none rendered; archived: no charts; grid from phase 2).

- [ ] **Step 1: Replace the component body** so tabs are data-driven, keeping the existing classes and the existing
  "Lists" and "Calendar" strings:

```tsx
import type { IconType } from "react-icons";
import { t } from "@lingui/core/macro";
import {
  HiCalendarDays,
  HiOutlineChartPie,
  HiOutlineTableCells,
  HiOutlineViewColumns,
} from "react-icons/hi2";
import { twMerge } from "tailwind-merge";

export type BoardView = "grid" | "board" | "calendar" | "charts";

interface ViewToggleProps {
  view: BoardView;
  onChange: (view: BoardView) => void;
  views: BoardView[];
}

const TAB_ICONS: Record<BoardView, IconType> = {
  grid: HiOutlineTableCells,
  board: HiOutlineViewColumns,
  calendar: HiCalendarDays,
  charts: HiOutlineChartPie,
};

const tabLabel = (view: BoardView) =>
  ({
    grid: t`Grid`,
    board: t`Lists`,
    calendar: t`Calendar`,
    charts: t`Charts`,
  })[view];

const ViewToggle = ({ view, onChange, views }: ViewToggleProps) => {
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
            onClick={() => onChange(v)}
            className={twMerge(
              baseButtonClasses,
              view === v ? activeClasses : inactiveClasses,
            )}
          >
            <Icon className="h-4 w-4" />
            <span className="hidden sm:inline">{tabLabel(v)}</span>
          </button>
        );
      })}
    </div>
  );
};

export default ViewToggle;
```

- [ ] **Step 2: Typecheck** (index.tsx will fail until Task 6 passes `views`; confirm that is the only error)

Run: `cd apps/web && pnpm typecheck`
Expected: one error in `src/views/board/index.tsx` about the missing `views` prop.

- [ ] **Step 3: Commit** (together with Task 6 if the repo's pre-commit hook runs typecheck; otherwise now)

```bash
git add apps/web/src/views/board/components/ViewToggle.tsx
git commit -m "feat(web): render board view tabs from a list"
```

---

### Task 4: Search box

**Files:**
- Create: `apps/web/src/views/ext-board/BoardSearch.tsx`

**Interfaces:**
- Produces: `BoardSearch` (no props). Reads and writes `?q=` itself. Exports
  `useBoardSearchQuery(): string` that returns the current `?q=` value (empty string when absent).

- [ ] **Step 1: Implement**

```tsx
import { useRouter } from "next/router";
import { t } from "@lingui/core/macro";
import { useEffect, useRef, useState } from "react";
import { HiMagnifyingGlass, HiXMark } from "react-icons/hi2";

import { useDebounce } from "~/hooks/useDebounce";
import { queryString } from "~/views/ext-reports/shared";

export function useBoardSearchQuery(): string {
  const router = useRouter();
  return queryString(router.query.q) ?? "";
}

export function BoardSearch() {
  const router = useRouter();
  const current = useBoardSearchQuery();
  const [open, setOpen] = useState(current.length > 0);
  const [value, setValue] = useState(current);
  const [debounced] = useDebounce(value, 200);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (debounced === current) return;
    const query = { ...router.query };
    if (debounced.trim()) query.q = debounced;
    else delete query.q;
    void router.replace({ pathname: router.pathname, query }, undefined, {
      shallow: true,
    });
    // Only react to the debounced value, so external navigation is not overwritten.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const clear = () => {
    setValue("");
    setOpen(false);
  };

  if (!open)
    return (
      <button
        type="button"
        aria-label={t`Search cards`}
        onClick={() => {
          setOpen(true);
          requestAnimationFrame(() => inputRef.current?.focus());
        }}
        className="flex h-[30px] items-center rounded-md border border-light-600 bg-light-50 px-2 text-light-900 hover:text-light-1000 dark:border-dark-600 dark:bg-dark-50 dark:text-dark-900 dark:hover:text-dark-1000"
      >
        <HiMagnifyingGlass className="h-4 w-4" />
      </button>
    );

  return (
    <div className="flex h-[30px] items-center gap-1 rounded-md border border-light-600 bg-light-50 px-2 dark:border-dark-600 dark:bg-dark-50">
      <HiMagnifyingGlass className="h-4 w-4 shrink-0 text-light-900 dark:text-dark-900" />
      <input
        ref={inputRef}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") clear();
        }}
        placeholder={t`Search cards`}
        aria-label={t`Search cards`}
        className="w-32 border-0 bg-transparent p-0 text-xs text-neutral-900 placeholder:text-light-900 focus:ring-0 sm:w-44 dark:text-dark-1000 dark:placeholder:text-dark-900"
      />
      <button
        type="button"
        aria-label={t`Clear search`}
        onClick={clear}
        className="text-light-900 hover:text-light-1000 dark:text-dark-900 dark:hover:text-dark-1000"
      >
        <HiXMark className="h-4 w-4" />
      </button>
    </div>
  );
}
```

Note: the input is focused with `requestAnimationFrame`; in the hidden desktop browser pane rAF can stall, so verify
focus with a real click in Task 7, not by script.

- [ ] **Step 2: Lint the file**

Run: `cd apps/web && pnpm eslint src/views/ext-board/BoardSearch.tsx`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add apps/web/src/views/ext-board/BoardSearch.tsx
git commit -m "feat(web): add board search box"
```

---

### Task 5: Reports panels component and Charts view

**Files:**
- Create: `apps/web/src/views/ext-reports/ReportsPanels.tsx`
- Modify: `apps/web/src/views/ext-reports/dashboard.tsx` (body becomes header plus `<ReportsPanels>`)
- Create: `apps/web/src/views/ext-board/BoardChartsView.tsx`

**Interfaces:**
- Produces: `ReportsPanels({ workspacePublicId, boardPublicId }: { workspacePublicId: string; boardPublicId: string | undefined })`
  and `BoardChartsView({ workspacePublicId, boardPublicId }: { workspacePublicId: string; boardPublicId: string })`.

- [ ] **Step 1: Create `ReportsPanels.tsx`** by moving the panel block out of `dashboard.tsx`:

```tsx
import Link from "next/link";
import { t } from "@lingui/core/macro";
import { HiOutlineInformationCircle } from "react-icons/hi2";

import { useGetReportSummary } from "@kan/api-client/ext-hooks";

import { PriorityBars } from "./components/PriorityBars";
import { RecentActivity } from "./components/RecentActivity";
import { StatusDonut } from "./components/StatusDonut";
import { SummaryTiles } from "./components/SummaryTiles";
import { TeamWorkload } from "./components/TeamWorkload";
import { PanelState } from "./shared";

export function useReportSummary(
  workspacePublicId: string,
  boardPublicId: string | undefined,
) {
  const ready = workspacePublicId.length >= 12;
  const query = useGetReportSummary(
    workspacePublicId,
    { boardPublicId },
    { query: { enabled: ready, select: (res) => res.data } },
  );
  const summary =
    query.data && "tiles" in query.data ? query.data : undefined;
  return {
    summary,
    failed: query.isError || (!!query.data && !summary),
    loading: query.isPending || !ready,
  };
}

export function ReportsPanels({
  workspacePublicId,
  boardPublicId,
}: {
  workspacePublicId: string;
  boardPublicId: string | undefined;
}) {
  const { summary, failed, loading } = useReportSummary(
    workspacePublicId,
    boardPublicId,
  );

  if (failed) return <PanelState state="error" />;

  return (
    <div className="space-y-6">
      {summary && summary.guessedStatusBoards.length > 0 && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
          <HiOutlineInformationCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <p>
            {t`Some lists have no status set, so their status is guessed from the list name. Set it in each board's menu under "Report statuses":`}{" "}
            {summary.guessedStatusBoards.map((board, i) => (
              <span key={board.publicId}>
                {i > 0 && ", "}
                <Link
                  href={`/boards/${board.publicId}`}
                  className="font-medium underline"
                >
                  {board.name}
                </Link>
              </span>
            ))}
          </p>
        </div>
      )}

      <SummaryTiles
        tiles={summary?.tiles}
        isLoading={loading}
        boardPublicId={boardPublicId}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <StatusDonut
          status={summary?.status}
          isLoading={loading}
          isError={failed}
          boardPublicId={boardPublicId}
        />
        <RecentActivity
          workspacePublicId={loading ? "" : workspacePublicId}
          boardPublicId={boardPublicId}
        />
        <PriorityBars
          priority={summary?.priority}
          isLoading={loading}
          isError={failed}
          boardPublicId={boardPublicId}
        />
        <TeamWorkload
          workload={summary?.workload}
          isLoading={loading}
          isError={failed}
          boardPublicId={boardPublicId}
        />
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Shrink `dashboard.tsx`** to the page shell. The header still needs `summary.boards`; it reads them
  through the same hook, so TanStack Query shares one request:

```tsx
import { useRouter } from "next/router";
import { t } from "@lingui/core/macro";

import { PageHead } from "~/components/PageHead";
import { useWorkspace } from "~/providers/workspace";
import { ReportsPanels, useReportSummary } from "./ReportsPanels";
import { queryString, ReportsHeader } from "./shared";

export default function ReportsDashboardView() {
  const router = useRouter();
  const { workspace } = useWorkspace();
  const boardPublicId = queryString(router.query.boardPublicId);
  const workspacePublicId = router.isReady ? workspace.publicId : "";
  const { summary } = useReportSummary(workspacePublicId, boardPublicId);

  return (
    <>
      <PageHead title={t`Reports | ${workspace.name}`} />
      <div className="m-auto h-full max-w-[1200px] p-6 px-5 md:px-12 md:py-10">
        <ReportsHeader boards={summary?.boards} boardPublicId={boardPublicId} />
        <ReportsPanels
          workspacePublicId={workspacePublicId}
          boardPublicId={boardPublicId}
        />
      </div>
    </>
  );
}
```

- [ ] **Step 3: Create `BoardChartsView.tsx`**

```tsx
import Link from "next/link";
import { t } from "@lingui/core/macro";

import { ReportsPanels } from "~/views/ext-reports/ReportsPanels";

export function BoardChartsView({
  workspacePublicId,
  boardPublicId,
}: {
  workspacePublicId: string;
  boardPublicId: string;
}) {
  return (
    <div className="h-full overflow-y-auto px-5 pb-10 md:px-8">
      <div className="mx-auto max-w-[1200px]">
        <div className="mb-4 flex justify-end">
          <Link
            href={`/reports?boardPublicId=${boardPublicId}`}
            className="text-xs text-light-900 underline hover:text-light-1000 dark:text-dark-900 dark:hover:text-dark-1000"
          >
            {t`Open in Reports`}
          </Link>
        </div>
        <ReportsPanels
          workspacePublicId={workspacePublicId}
          boardPublicId={boardPublicId}
        />
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Check `/reports` still renders the same.** With the web dev server running, open
  `http://localhost:3000/reports` in the browser pane and confirm the tiles show the same numbers as before
  (Report Test workspace: 1 overdue, 1 due soon, 3 completed, 8 created).

- [ ] **Step 5: Lint and commit**

```bash
cd apps/web && pnpm eslint src/views/ext-reports src/views/ext-board && cd ../..
git add apps/web/src/views/ext-reports apps/web/src/views/ext-board/BoardChartsView.tsx
git commit -m "feat(web): share report panels and add board charts view"
```

---

### Task 6: Wire into the board page

**Files:**
- Modify: `apps/web/src/views/board/index.tsx` (lines cited from `origin/main` at `fc8bb945`; re-check before
  editing)

**Interfaces:**
- Consumes: `parseBoardView`, `filterListsBySearch` (Task 2), `ViewToggle` `views` prop (Task 3), `BoardSearch`,
  `useBoardSearchQuery` (Task 4), `BoardChartsView` (Task 5).

- [ ] **Step 1: Imports.** Next to the existing `ListStatusModal` import (around line 66):

```ts
import { BoardChartsView } from "~/views/ext-board/BoardChartsView";
import { BoardSearch } from "~/views/ext-board/BoardSearch";
import { useExtBoardView } from "~/views/ext-board/useExtBoardView";
```

- [ ] **Step 2a: Create the hook** `apps/web/src/views/ext-board/useExtBoardView.ts`, so the board page gets one
  call instead of inline logic:

```ts
import { useRouter } from "next/router";
import { useMemo } from "react";

import type { BoardView } from "~/views/board/components/ViewToggle";
import type { BoardList } from "~/views/board/types";
import { useBoardSearchQuery } from "./BoardSearch";
import { filterListsBySearch, parseBoardView } from "./boardView";

export function useExtBoardView(
  boardData:
    | { isArchived: boolean; lists: BoardList[]; workspace: { cardPrefix: string | null } }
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
```

  If `cardPrefix` is typed `string` (not nullable) on the board response, keep the `?? null` anyway; it is harmless.

- [ ] **Step 2b: Call it.** Delete the `requestedView` / `view` / `handleViewChange` block (around lines 199-212) and
  add, just below the `useGetBoard` call (it needs `boardData`):

```ts
  const {
    view,
    availableViews,
    setView: handleViewChange,
    searchActive,
    visibleLists,
  } = useExtBoardView(boardData, !!isTemplate);
```

  Replace the three ext-board imports from Step 1 with `BoardChartsView`, `BoardSearch` and `useExtBoardView`. If any
  code between the old block and `useGetBoard` reads `view`, move that code below the new call; run typecheck after
  this step.

- [ ] **Step 3: Cards per list read the filtered lists.** In `baseCardsByList` (around line 449):

```ts
  const baseCardsByList = useMemo(() => {
    const map: Record<string, BoardCard[]> = {};
    visibleLists.forEach((list) => {
      map[list.publicId] = list.cards;
    });
    return map;
  }, [visibleLists]);
```

- [ ] **Step 4: Card drag off during search.** On `CardList` (around line 1036):

```tsx
                                canEditCard={!!canEditCard && !searchActive}
```

  `SortableCard` uses this only for `disabled` on its sortable, which covers mouse and keyboard sensors. List drag is
  untouched.

- [ ] **Step 5: Header controls** (around lines 871-882): pass `views`, add the search box, hide Filter and Search on
  Charts:

  The toggle already sits inside Kan's `!isTemplate` block, so templates never see it.

```tsx
                    <ViewToggle
                      view={view}
                      onChange={handleViewChange}
                      views={availableViews}
                    />
                    {view !== "charts" && (
                      <>
                        <BoardSearch />
                        <Filters
                          labels={boardData.labels}
                          members={boardData.workspace.members.filter(
                            (member) => member.user !== null,
                          )}
                          assignedMemberPublicIds={
                            new Set(boardData.assignedMemberPublicIds)
                          }
                          lists={boardData.allLists}
                          isLoading={!boardData}
                        />
                      </>
                    )}
```

- [ ] **Step 6: Render switch** (around lines 942-960): Calendar receives the filtered lists; Charts renders the new
  view:

```tsx
          {view === "charts" && boardData ? (
            <BoardChartsView
              workspacePublicId={boardData.workspace.publicId}
              boardPublicId={boardId ?? ""}
            />
          ) : view === "calendar" ? (
            boardData && (
              <CalendarView
                lists={visibleLists}
                /* other props unchanged */
              />
            )
          ) : (
            /* existing board branch unchanged */
          )}
```

- [ ] **Step 7: Typecheck, lint, unit tests**

```bash
cd apps/web && pnpm typecheck && pnpm eslint src/views/board src/views/ext-board src/views/ext-reports && pnpm vitest run src/views
```

Expected: no type or lint errors; all tests pass (existing `memberFilters` and `boardUpdates` plus 13 new).

- [ ] **Step 8: Commit**

```bash
git add apps/web/src/views/board/index.tsx apps/web/src/views/board/components/ViewToggle.tsx apps/web/src/views/ext-board/useExtBoardView.ts
git commit -m "feat(web): add board view tabs, search and charts tab"
```

---

### Task 7: Verify in the app, translations, PR

- [ ] **Step 1: Extract strings**

Run: `pnpm lingui:extract`
Expected: new strings (Grid, Charts, Search cards, Clear search, Open in Reports) added to the locale catalogs; commit
the catalog changes.

- [ ] **Step 2: Browser check** (web on :3000 against the running API; Report Test workspace, IT Support board):
  1. Tabs show Lists, Calendar, Charts; `?view=` follows clicks; reload keeps the tab.
  2. Search `review` on Lists: only "Review firewall rules" stays; every list column stays; dragging a card does
     nothing; dragging a list still works. Clear restores all cards.
  3. Search `rt-2` matches the card numbered RT-2. Search `high` matches cards with the High label.
  4. Calendar with a search active shows only matching cards.
  5. Charts shows the panels for this board with matching numbers to `/reports?boardPublicId=...`; Filter and Search
     are hidden; "Open in Reports" goes to the reports page filtered to this board.
  6. An archived board has no Charts tab, and `?view=charts` falls back to Lists.
  7. A template board shows only Lists.
  8. Light and dark mode.
- [ ] **Step 3: Full checks**

```bash
pnpm lint && pnpm typecheck
```

Expected: no new errors versus `origin/main` (compare counts if upstream already has some).

- [ ] **Step 4: Push and open the PR** on `AlexMakesC0de/kan` with screenshots (Lists with search, Charts tab) pushed to
  the `pr-assets` branch under `pr-<number>/`, following PR 1. Set phase 1 to "in review" in the spec's phase table
  in the same PR; set it to "done" when it merges.

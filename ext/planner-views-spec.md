# Planner-style views and My Day

Status: design approved in chat on 2026-12-01; revised after two independent reviews (correctness and security;
scope and feasibility). Awaiting the user's review of this document.

Goal: give Kan the everyday views staff know from Microsoft Planner, without leaving Kan's data model. Each phase
ships as its own PR on its own `feat/` branch, in this order. Phases are marked done here as they merge.

| Phase | Scope | Status |
| --- | --- | --- |
| 1 | Board view tabs (Grid / Lists / Calendar / Charts) and board search | done |
| 2 | Shared rules move, then the Grid view (read-only table) | done |
| 3a | Unscheduled tasks panel on the calendar | done |
| 3b | Calendar Week view (desktop) | done |
| 4 | My Day page (pinned for today, suggestions, Assigned to me) | in review |

## Shared rules

- **Upstream footprint.** New code lives in `apps/web/src/views/ext-board/` (phases 1 to 3b),
  `apps/web/src/views/ext-my-day/` (phase 4) and `apps/api/src/modules/ext-my-day/`. Each phase names every upstream
  file it edits; edits there are small and additive, and logic lives in extension files.
- **Priority and status rules.** `LIST_STATUSES`, `PRIORITIES`, `defaultListStatus`, `resolveListStatus` and
  `resolvePriority` move from `apps/api/src/modules/ext-reporting/reporting.rules.ts` to
  `packages/shared/src/ext/rules.ts`, exported as `@kan/shared/ext` (new entry in `packages/shared/package.json`
  exports). The API DTO and service import from there. The spec file moves to `packages/shared/src/ext/rules.test.ts`
  so the shared package's vitest picks it up. The duplicate `ListStatus` and `Priority` types in
  `apps/web/src/views/ext-reports/shared.tsx` are replaced by the shared ones.
- **Done** means the card's list resolves to `done`.
- **List statuses on the board page.** Fetched with the generated `useGetListStatuses` hook (same query key the
  `ListStatusModal` uses, so saving there refreshes the views). Enabled only when the board is not a template (the
  endpoint returns 404 for templates). A list missing from the response (for example created after the fetch) falls
  back to `defaultListStatus(list.name)`; the query refetches when the board's set of list IDs changes.
- **Access.** Phases 1 to 3b rely on Kan's existing board permissions (the board page already enforces them). Phase 4
  uses the reports rule; see Phase 4.
- **Templates** show the Lists view only, as today.
- **i18n.** Every new string uses Lingui `t`.
- **States.** Every new view has loading, error and empty states.

## Phase 1: view tabs and board search

Upstream files edited: `views/board/components/ViewToggle.tsx`, `views/board/index.tsx`.

### Board page wiring

- One hook, `useExtBoardView(boardData, router)` in `views/ext-board/`, returns the active view, the search query,
  the search-filtered board data, and from phase 2 the list statuses. `index.tsx` gets: one call to the hook; one swap where
  `baseCardsByList` is built so it reads the filtered lists; `canEditCard && !searchActive` passed to the card drag
  path; one render switch over the four views.

### View tabs

- `BoardView` becomes `"grid" | "board" | "calendar" | "charts"`. `ViewToggle` renders four tabs in this order:
  Grid, Lists (the existing label, kept so existing translations stay valid), Calendar, Charts. `?view=` keeps the
  choice; no parameter or an unknown value means `board`.
- The Grid tab is hidden until phase 2 ships.
- The Charts tab is hidden on archived boards, because the reports endpoints exclude archived boards.

### Search

- A search icon button in the board header next to Filter expands into a text box. The value lives in `?q=`, written
  with a shallow `router.replace`, debounced 200 ms. Esc or the clear button empties it. `q` is not part of the board
  query key, so typing does not refetch.
- Matching is a pure function `matchesCardSearch(card, query, cardPrefix)` in `views/ext-board/search.ts`:
  case-insensitive substring on the card title, the card number as shown (`<prefix>-<number>`, for example `RT-4`)
  and label names.
- It filters the Lists, Grid and Calendar views on top of the existing filters. Lists stay visible even when empty.
- While a search is active, card drag is disabled (each card's sortable is disabled, which covers the mouse and
  keyboard sensors) because a card's new index would be computed against a filtered list. List drag stays enabled. Context-menu
  moves are unaffected (they do not depend on the filtered order).
- On the Charts tab the Filter and Search controls are hidden, because the charts show whole-board totals.

### Charts tab

- `ReportsPanels({ workspacePublicId, boardPublicId })` is extracted from `views/ext-reports/dashboard.tsx` (guessed
  status banner, tiles, donut, activity, priority, workload) and used by both the dashboard and the Charts tab. No new
  API.
- The Charts tab passes `boardData.workspace.publicId`, not the workspace provider's value, which can lag when the
  board belongs to a different workspace than the one last selected.
- A link "Open in Reports" goes to `/reports?boardPublicId=...`.

## Phase 2: shared rules move, then Grid view

First commit: the rules move described under Shared rules, with the moved tests passing.

Then `views/ext-board/GridView.tsx`, fed by the board data the board page already loads (no new API).

- Columns: Title (with card number), List, Status, Priority, Assignees (avatars), Due (red when before the start of
  local today and the card is not done), Labels (chips).
- Sorting by clicking a header: Title, List (list order), Status, Priority, Due (cards without a date last). Default
  order is list order then card index, matching the Lists view. Sort state lives in `?sort=` and `?dir=`.
- Respects the existing filters and the search box.
- Rows carry `data-card-id` and sit inside the existing `CardContextMenu`, so right-click gives the same menu as on the
  board.
- Clicking a row opens the card with the same href the Lists view uses.
- States: skeleton rows while loading; "No cards match" when filters or search remove every card; "No cards yet" when
  the board has none. Below the `md` breakpoint the table scrolls horizontally with the Title column pinned.
- Editing cells is out of scope.

## Phase 3a: Unscheduled tasks panel

Upstream files edited: `views/board/components/CalendarView.tsx`, `views/board/index.tsx`.

### CalendarView changes (kept to these)

- Export `DraggableCalendarCard` and `DroppableDayCell` so extension components reuse them.
- A `sidePanel` render slot. The `DndContext` moves up one level so it wraps both the day grid and the slot.
- `handleDragEnd` gains a branch for a card with no source day (dragged from the panel): drop on a day sets that date.
  Dropping a dated card on the droppable with id `unscheduled` clears its date. The drag overlay looks the card up in
  the panel list as well as the days.
- `pendingMove.dueDate` and `onCardDrop`'s `dueDate` become `Date | null`. In `index.tsx`, `handleCalendarCardDrop`
  accepts `null` and passes it to the existing `setDueDate` quick action, which already accepts `null` end to end (the
  API logs `card.updated.dueDate.removed`).

### Panel

- `views/ext-board/UnscheduledPanel.tsx`: cards with no due date whose list is not Done, in list order then card
  index, respecting filters and search. Drop target id `unscheduled`.
- "Add card" opens the existing new card form with no due date in the first visible list, the same list a calendar
  date click uses. This needs a new `openNewCardUndated` callback in `index.tsx`, because `openNewCardForDate` requires
  a date.
- Collapsible (state in `localStorage`); hidden below the `lg` breakpoint, where the calendar shows a compact month.
- Drag and add follow `canEditCard` and `canCreateCard`, as the calendar does today.

## Phase 3b: Calendar Week view

Upstream file edited: `views/board/components/CalendarView.tsx` (a Month / Week switch in its header and a branch that
renders `WeekView` instead of the month grid).

- `views/ext-board/WeekView.tsx` reuses the exported card and day-cell components and the shared drag context.
- `?range=week` selects Week; default Month. Previous and Next move by one week. The header shows the week range.
- Seven full-height day columns starting on the workspace's `weekStartDay`, every card due that day (no "+N more"
  limit). Drag to reschedule and click an empty area to create a card due that day, as in Month. The Unscheduled panel
  shows here too.
- Desktop only: below the `lg` breakpoint the switch is hidden and the compact month shows.

## Phase 4: My Day

Upstream files edited: `components/SideNavigation.tsx` (nav item), `views/board/components/CardContextMenu.tsx` (one
line rendering the extension menu item), `apps/api/src/app.module.ts` (module registration), `apps/api/openapi.json` and the
extension generated client (regenerated).

### Scope

My Day is per workspace: the page shows pins on boards of the current workspace. Pruning of old pins is per user,
across workspaces.

### Page

- Route `/my-day`, first item in the side navigation above Boards, shortcut G D (G B, G T, G R, G M and G S are taken).
  The icon reuses the boards Lottie asset. Layout matches `/reports`.
- **My Day**: the user's pins for today. Each row shows title, board, list, due date and an unpin button; a pinned
  card that has moved to a Done list stays, shown as done, until the day ends. Clicking a row opens the card.
- **Suggestions** (collapsible, under My Day): computed on the client from the Assigned to me data, minus pinned
  cards: cards due before the end of local today. Each has a pin button.
- **Assigned to me**: the user's open cards across accessible boards from the existing
  `GET /workspaces/:workspacePublicId/reports/cards?assignee=me` endpoint, grouped on the client by local time:
  Overdue (due before the start of local today), Today, This week (rest of the calendar week starting on the
  workspace's `weekStartDay`), Later, No date. When the response is `truncated` (500 cap) a note says so.
- Each section has its own loading, error and empty state.
- "Add to My Day" in the card context menu, from `views/ext-board/MyDayMenuItem.tsx`, on regular boards only. It
  always adds (the call is idempotent); unpinning happens on `/my-day`, so board pages need no pin data.

### Data

Table `ext_my_day` in `packages/db/src/ext/schema.ts`, migrated through the extension migration folder:

| Column | Type | Notes |
| --- | --- | --- |
| `userId` | uuid | FK `user.id`, cascade delete |
| `cardId` | bigint | FK `card.id`, cascade delete |
| `day` | date | the user's local date when pinned |
| `createdAt` | timestamp | default now |

Primary key (`userId`, `cardId`, `day`). Index on (`userId`, `day`). RLS enabled with no policies, like
`ext_list_status`. The migration also reserves the `my-day` workspace slug, as the reports migration reserved
`reports`. The migration is additive, so it works with the previous release.

"Clears overnight" means reads return only rows for the requested `day`. Rows older than one day before the requested
day are deleted on PUT for the same user, so no scheduled job is needed and a second device a time zone behind keeps
its current day.

### Today

The client sends its local date as `day=YYYY-MM-DD`. The server accepts it only within one day of the server's UTC
date (covers every time zone), else 400.

### API

Module `apps/api/src/modules/ext-my-day/`, tag `Extended Reports` so it generates into the extension client.

| Method and path | Purpose |
| --- | --- |
| `GET /workspaces/:workspacePublicId/my-day?day=` | The user's pins for `day` in this workspace |
| `PUT /cards/:cardPublicId/my-day?day=` | Pin a card for `day` (idempotent), prune old rows |
| `DELETE /cards/:cardPublicId/my-day?day=` | Unpin (idempotent) |

- Every call acts only on the signed-in user's rows; there is no user parameter.
- **Read and pin use the same checks as the reports `resolveScope`:** active workspace membership, `board:view` and
  `card:view`, boards from `getAccessibleBoards` (regular, not archived, not deleted; membership-only for
  non-admins), cards that are active (`activeCard`: not deleted, not archived) in non-deleted lists. A pinned card
  that later fails these checks is not returned. Pinning a card that fails them returns 404 (no existence leak).
- `PUT` and `DELETE` return 200 with `{ success: true }`, because the generated client reads every response as JSON.
- `DELETE` succeeds for the user's own row whether or not the card is still accessible, so a stale pin can always
  be removed; it reveals nothing about cards the user cannot see.
- Responses return card, board and list public IDs and names, title, due date, priority and status. No internal IDs
  and no emails.

## Testing

- Unit: `matchesCardSearch`; Grid sorting; Week day generation (week start, month and year boundaries); the shared
  priority and status rules (tests move with them); Assigned to me grouping across local midnight.
- Calendar: drop from panel to day sets the date; drop from day to panel clears it; drop on the same day does nothing.
- API (phase 4): pin and unpin are idempotent; a user never sees another user's pins; pins for other days are not
  returned; PUT prunes only rows older than the allowed window; `day` outside the window is 400; pinning a card that is
  archived, deleted, in a deleted list, on a template, archived or inaccessible board returns 404; losing board
  membership hides the pin; DELETE of a stale pin succeeds.
- Tests run against an isolated database as the reporting tests do; no shared data.
- Each phase is checked in the running app (light and dark) before its PR, with screenshots on the PR.

## Out of scope

- Editing cells in the Grid.
- A "complete" checkbox that moves a card to a Done list.
- Start dates and multi-day bars (cards only have a due date).
- Notifications or reminders for My Day.
- Week view on small screens.

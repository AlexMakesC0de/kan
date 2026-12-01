# Planner-style views and My Day

Status: design approved in chat on 2026-12-01; revised after two independent reviews (correctness and security;
scope and feasibility). Phases 5 to 7 added after the user approved their design, revised after the same two reviews; awaiting the user's review.

Goal: give Kan the everyday views staff know from Microsoft Planner, without leaving Kan's data model. Each phase
ships as its own PR on its own `feat/` branch, in this order. Phases are marked done here as they merge.

| Phase | Scope | Status |
| --- | --- | --- |
| 1 | Board view tabs (Grid / Lists / Calendar / Charts) and board search | done |
| 2 | Shared rules move, then the Grid view (read-only table) | done |
| 3a | Unscheduled tasks panel on the calendar | done |
| 3b | Calendar Week view (desktop) | done |
| 4 | My Day page (pinned for today, suggestions, Assigned to me) | done |
| 5 | People view (columns per person, drag to reassign) | done |
| 6 | Card start dates and the Timeline view (Gantt) | done |
| 7 | Goals view (board goals with linked cards) | done |

Phases 5 to 7: design approved in chat on 2026-12-01. A Planner plan maps to a Kan board (buckets are lists, tasks are
cards), so the new views are board tabs. Planner portfolios (groups of plans) are out of scope; the workspace and the
Reports page cover the closest need.

## Shared rules

- **Upstream footprint.** New code lives in `apps/web/src/views/ext-board/` (phases 1 to 3b and 5 to 7),
  `apps/web/src/views/ext-my-day/` (phase 4), `apps/api/src/modules/ext-my-day/`, `ext-schedule/` and `ext-goals/`
  (phases 4, 6 and 7) and `packages/db/src/ext/`. Each phase names every upstream file it edits; edits there are small
  and additive, and logic lives in extension files.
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
- **Access.** Phases 1 to 3b and 5 rely on Kan's existing board permissions (the board page already enforces them,
  and phase 5 writes only through upstream endpoints). Phase 4 uses the reports rule; see Phase 4. Phases 6 and 7 use
  the board rule; see "Phases 5 to 7: shared rules".
- **Activity feed.** Start-date and goal changes create no `card_activity` rows, because the activity type is an
  upstream Postgres enum. Assignee and due-date changes made from the new views go through upstream endpoints and are
  logged as today.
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
  Grid, Board (renamed from Lists in phase 5, matching Planner), Calendar, Charts. `?view=` keeps the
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
- On the Charts tab the Filter and Search controls stay in place but are disabled (greyed out, with a "Not available in
  this view" hint), because the charts show whole-board totals. A search query is kept for the views that use it.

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
  The icon is a sun (`HiOutlineSun`, through an optional plain `icon` prop on `ReactiveButton`). Layout matches `/reports`.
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

## Phases 5 to 7: shared rules

- **Tabs.** Order: Grid, Board, Calendar, Timeline, People, Goals, Charts (`?view=timeline`, `people`, `goals`).
  Phase 5 edits `views/board/components/ViewToggle.tsx` once, adding all three to `BoardView`, the icons and the
  labels. Which tabs show is decided only in `views/ext-board/boardView.ts`, so phases 6 and 7 do not touch
  `ViewToggle`. Labels show while the header has room. `views/ext-board/useFitToolbar.ts` watches the header: when
  it overflows, the tabs become icons only (label kept in `aria-label` and `title`), and if it still overflows the
  toolbar moves to its own row under the title. Each step remembers the width it needed and undoes itself once that
  width is back, so the layout does not flicker. Templates still show Lists only.
- **Archived boards** behave as upstream: no extra lock. Lists and Calendar stay editable there today and card writes
  have no archive check, so the new views and endpoints do not add one.
- **Free cloud plan.** Timeline, People and Goals follow Calendar: when `isFreeCloudPlan` is set they show the same
  upgrade prompt instead of the view.
- **List statuses** load for People and Timeline as for Grid and Calendar (`needsStatuses`), so Done and Late are right.
- **Filter and Search** apply to People and Timeline. On Goals they are disabled, as on Charts, because goal cards
  come from the goals API.
- **Other people's changes.** Start dates and goals refresh after your own writes and when the window regains focus.
  Board events do not carry them in this version.
- **Keyboard.** The keyboard path for reassigning is the existing Members submenu in the card menu. Timeline bars and
  titles are focusable and open the card, where start and due are edited. Every button and menu works with the
  keyboard.

### Board rule (phases 6 and 7)

- **Order of checks**, every endpoint:
  1. Resolve the card, goal or board by public ID.
  2. `assertPermission` (`board:view` for reads; for writes, the card rule below or `card:edit`) and
     `assertBoardAccess`.
  3. The board is not deleted and not a template, and a card is active (`activeCard`) in a non-deleted list.
  4. Validation (400s).
- Any failure in steps 1 to 3 is a 404, wrapping the helpers' 403s as `MyDayService.pin` does, so nothing leaks about
  boards or cards the user cannot see. 400s come only after access passed.
- Card writes (start date) use `assertCanEdit(..., card.createdBy)`, the rule upstream uses for due dates, so a card's
  creator can edit both. Goal writes need `card:edit`.

## Phase 5: People view

Upstream files edited: `views/board/components/ViewToggle.tsx` (tabs, see above; the Lists tab becomes Board with the
squares icon), `components/ReactiveButton.tsx` and `components/SideNavigation.tsx` (sun icon for My Day),
`views/board/components/NewCardForm.tsx` (an `initialMemberPublicIds` prop, kept on "create another"),
`views/board/index.tsx` (render branch and an `openNewCardForMember` callback).

`views/ext-board/PeopleView.tsx`, fed by the board data the page already loads (no new API).

- **Columns:**
  - Unassigned first, then one column per person assigned to a visible card (after filters and search), from
    `card.members`, sorted by display name.
  - A "Show everyone" toggle (state in `localStorage`) adds empty columns for `boardData.workspace.members` who have a
    user and are not paused.
  - Columns for paused people or people no longer on the board still show their cards but are not drop targets; the
    API refuses to assign them.
- **Column header:** avatar, name, Incomplete count (cards not Done) and Late count (not Done and due before the start
  of local today). A bar under the name is red when Late is above zero, else blue.
- **Body:**
  - The person's cards grouped by list, in list order then card position, each group collapsible with a count.
  - Done cards are hidden behind a "Show completed" toggle per column.
  - Cards show title, card number, due date (red when late) and label dots. Clicking a card opens it with the same
    href the Lists view uses, and cards sit inside the existing `CardContextMenu`.
- **Add task** in a column opens the existing new card form in the first visible list, with that person preset as
  assignee. Unassigned presets nobody; paused and off-board columns have no Add task.
- **Drag to reassign** needs `canEditCard` and is disabled while a search is active. Both calls run in one mutation
  (`toggleCardMember` flips an assignment):
  - Drop on another person: toggle the target; the response must say `newMember: true`. Then toggle the source; it
    must say `newMember: false`. If the target is already on the card, skip the first call.
  - Drop on Unassigned: toggle the source only. Drag from Unassigned: toggle the target only.
  - Any unexpected `newMember` value stops the sequence. Unexpected values and failures both refetch the board and
    show an error popup, instead of restoring a snapshot that would hide a write that already succeeded.
  - The card moves optimistically. Same column: nothing.
- A card with several assignees shows in each of their columns; dragging one copy changes only that person.
- States: skeleton columns while loading; "No cards match" when filters or search remove every card; "No cards yet"
  on an empty board. Columns scroll horizontally when they don't fit.

## Phase 6: card start dates and the Timeline view

Upstream files edited:
- `views/card/index.tsx`: one line in `CardRightPanel` rendering the extension Start date field under Due date.
- `views/board/index.tsx`: render branch.
- `apps/api/src/app.module.ts`, `apps/api/openapi.json` and the extension client (regenerated).

### Data

Table `ext_card_schedule` through the extension migrations:
- `cardId` bigint primary key, FK `card.id`, cascade delete.
- `startDate` timestamp not null, without time zone like `card.dueDate`.
- `updatedAt` timestamp.

Clearing a start date deletes the row. RLS enabled with no policies. Additive migration.

### API

Module `apps/api/src/modules/ext-schedule/`, tag `Extended Reports`, board rule above.

| Method and path | Purpose |
| --- | --- |
| `GET /boards/:boardPublicId/schedule` | `{ items: [{ cardPublicId, startDate }] }` for the board's active cards |
| `GET /cards/:cardPublicId/start-date` | `{ startDate }` (null when unset) |
| `PUT /cards/:cardPublicId/start-date` | Body `{ startDate: ISO datetime or null }`; returns `{ startDate }` |

- The client sends the local start of the chosen day.
- `startDate` must not be after the card's due date when it has one: 400 "Start date must be on or before the due
  date".
- A due date later moved before the start is allowed upstream. The Timeline then draws a one-day bar on the due day,
  and the card view shows the start date in red.

### Card view

`views/ext-board/StartDateField.tsx`, rendered in `CardRightPanel` under Due date with the `DueDateSelector` look:
set, change or clear.
- It reads `GET /cards/:cardPublicId/start-date` and edits with the card view's existing `canEdit`
  (`canEditCard || isCreator`).
- Hidden on templates, and on archived cards (the endpoint is 404 for them). A save also invalidates the board's
  schedule query.
- A start date after the due date is refused before saving, with the same message the API returns.

### Timeline

`views/ext-board/TimelineView.tsx`, fed by the board data plus the schedule, respecting filters and search.

- **Left pane** (fixed width, scrolls vertically with the chart): one row per list, collapsible (state in
  `localStorage` per board), then its cards in list order: card number, done marker, title, assignee avatars.
- **Chart:**
  - A day grid with month and day headers, weekend shading and a today line.
  - Zoom `?zoom=week|month` (day width 40 and 16 px; default month).
  - "Go to today", plus previous and next buttons that scroll by one screen.
  - The range covers dated cards within 12 months either side of today, and never less than eight weeks around today.
    Bars outside the range are clipped, with an arrow at the edge.
- **Bars** use local calendar days:
  - Start and due: from the start day to the due day.
  - Due only, or start only: one day.
  - Start after due: one day on the due day.
  - No dates: the row shows no bar.
  - Done cards' bars are muted; late cards (due before today and not done) are red.
  - Each list row has a summary bar from its earliest bar start to its latest bar end.
  - A bar too short for its title shows the title beside it.
- **Editing** needs `canEditCard`. All shifts use calendar-day arithmetic (`addDays`), so DST changes cannot move a
  date to the wrong day.
  - Drag a bar to move it by whole days. The start stays at the start of its day; the due date keeps its local time
    of day.
  - Drag the left edge to set the start, never past the due day. Dragging the left edge of a due-only bar creates a
    start.
  - Drag the right edge to set the due day, never before the start, keeping its time of day. Dragging the right edge
    of a start-only bar creates a due date at local midnight.
  - Click an empty row track on a card with no dates to give it a due date at local midnight that day, as a calendar
    drop does.
- **Writing a move that changes both dates:**
  - Order: due first when moving later, start first when moving earlier, so the start-before-due rule never fails
    mid-move.
  - Due goes through the upstream update card call; start goes through the extension endpoint.
  - If the second write fails, a compensating write restores the first date. Then the board and schedule refetch and an
    error popup shows.
- Clicking a bar or title opens the card. Desktop only: below the `lg` breakpoint the tab shows a short note pointing to
  Lists and Calendar.
- States:
  - Skeleton rows while loading.
  - A failed schedule load shows the error state over the chart only; titles still render.
  - "No cards match" or "No cards yet" as in Grid.

## Phase 7: Goals view

Upstream files edited:
- `views/board/components/CardContextMenu.tsx`: one line rendering the extension menu item, next to Add to My Day.
- `views/board/index.tsx`: render branch, and disabling Filter and Search on Goals.
- `apps/api/src/app.module.ts`, `apps/api/openapi.json` and the extension client (regenerated).

### Data

- `ext_goal`:
  - `id` bigserial primary key; `publicId` varchar(12), unique.
  - `boardId` bigint, FK `board.id`, cascade delete.
  - `name` text (1 to 200 characters); `description` text, nullable (up to 2000).
  - `status`: enum `ext_goal_status` with values `not_started`, `on_track`, `at_risk`, `behind`, `done`, `cancelled`;
    default `not_started`.
  - `endDate` date, nullable.
  - `createdBy` uuid, FK `user.id`, set null on delete.
  - `createdAt`, `updatedAt` timestamps; `deletedAt` timestamp, nullable (soft delete).
  - Index on `boardId`.
- `ext_goal_card`:
  - `goalId` FK `ext_goal.id` and `cardId` FK `card.id`, both cascade delete.
  - Primary key (`goalId`, `cardId`); index on `cardId`.
  - A card can belong to several goals.
- Both tables have RLS enabled with no policies. Additive migration.
- At most 100 live goals per board (400 beyond that). The count and the insert run in one transaction that locks the
  board row, so concurrent creates cannot pass the cap.

### API

Module `apps/api/src/modules/ext-goals/`, tag `Extended Reports`, board rule above.

| Method and path | Purpose |
| --- | --- |
| `GET /boards/:boardPublicId/goals` | Live goals, newest first, each with its linked active cards and progress |
| `POST /boards/:boardPublicId/goals` | Create `{ name, description?, status?, endDate? }` |
| `PUT /goals/:goalPublicId` | Partial update of the same fields |
| `DELETE /goals/:goalPublicId` | Soft delete |
| `PUT /goals/:goalPublicId/cards/:cardPublicId` | Link (idempotent); the card must be on the goal's board, else 404 |
| `DELETE /goals/:goalPublicId/cards/:cardPublicId` | Unlink (idempotent) |

- A goal's access is its board's; a deleted goal is a 404.
- Each goal returns:
  - Its public ID, name, description, status and end date.
  - `progress: { done, total }` over linked active cards. Done uses the shared status rule with the board's stored list
    statuses.
  - Its cards: public ID, card number, title, due date, list public ID and name, status, priority, and assignees
    (workspace member public ID, name, and avatar URL resolved with `createAvatarUrlResolver`, as the board endpoint
    does).
  - No internal IDs and no emails.
- Links to archived or deleted cards are kept but not returned or counted, so restoring a card brings it back.
- Writes return the updated goal, or `{ success: true }` for link, unlink and delete.
- Malformed bodies (an empty name, a bad date, an unknown status) are 400 from the DTO validation pipe, before the
  service runs.

### Goals tab

`views/ext-board/GoalsView.tsx`:
- **Add goal** opens an inline form: name, optional end date and status.
- **One panel per goal:**
  - Collapse chevron, name (edit in place), status chip (menu to change), end date (red when past and the goal is
    not done or cancelled), "N tasks" and a progress bar "D of N done".
  - A table of linked cards: number, done marker, title, assignees, priority, due date (red when late).
  - A row's unlink button removes it from the goal. "Link tasks" opens a searchable picker of the board's cards not
    yet linked, from its own unfiltered board query, so the board's filter parameters cannot hide cards.
  - The panel menu edits the description or deletes the goal (with confirmation).
- Clicking a card opens it.
- Edits need `canEditCard`; otherwise the view is read-only.
- States: loading, error, "No goals yet" with the Add goal button.

### Card menu

`views/ext-board/GoalMenuItem.tsx`: "Link to goal" submenu in the card context menu, listing the board's goals with a
check on linked ones; choosing one links or unlinks.
- Hidden on templates and for users without `card:edit`.
- The goals query runs only when the submenu first opens, so boards that never use goals make no extra request.
- The submenu says "No goals yet" when the board has none.

## Testing

- Unit: `matchesCardSearch`; Grid sorting; Week day generation (week start, month and year boundaries); the shared
  priority and status rules (tests move with them); Assigned to me grouping across local midnight.
- Unit (phases 5 to 7):
  - People column building: Unassigned, multi-assignee cards, Show everyone, paused and off-board people, Late counts
    across local midnight.
  - The reassign sequence for every drop case, including an unexpected `newMember` that stops it.
  - Timeline bar layout: each date combination, start after due, DST changes, zoom widths, range clamping.
  - Edge and bar drag date maths across a DST change, and the write order and compensating write for a two-date move.
  - Goal progress counting.
- API (phases 6 and 7):
  - A start date after the due date is 400, and only after access passes.
  - A template, deleted or inaccessible board, an inaccessible card, or a card in a deleted list is 404, never 403.
  - A card's creator without `card:edit` can set its start date.
  - Schedule and goals omit archived and deleted cards.
  - Linking a card from another board is 404, and link and unlink are idempotent.
  - Deleted goals are hidden and are 404 on write.
  - The 100-goal cap holds under concurrent creates. The test runs on in-memory PGLite, which serializes transactions,
    so it proves the count and insert share one transaction, not the board row lock under real parallel load.
  - Responses carry no internal IDs and no emails.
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
- Multi-day bars on the Calendar (start dates show on the Timeline only).
- Notifications or reminders for My Day.
- Week view on small screens.
- Planner portfolios, workspace-wide goals, and goal status set automatically from cards.
- Task dependencies and critical path on the Timeline.
- Activity-feed entries for start dates and goals.
- Duplicating a card or making a template does not copy start dates or goal links.
- Live updates of start dates and goals for other viewers (they refresh on focus).

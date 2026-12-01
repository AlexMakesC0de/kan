# Extended reporting: design spec

Status: implemented on `feat/reporting-dashboard`, after two independent reviews (correctness and security; scope and
maintainability).

## Goals

1. See across all boards who is assigned to what.
2. A workspace dashboard with overview charts: status, priority, team workload, recent activity, due dates.
3. Per-board status mapping so "completed", "in progress" and "overdue" mean the same thing on every board.

Out of scope: work types, related spaces, a priority field on cards, Power BI or Fabric mirroring, MCP tools for
reports.

## Fork rules

- Additions live in new ext-named files. Upstream files change only at the touchpoints listed below.
- extension migrations, generated client code and schema are kept apart from upstream's so upstream merges never conflict
  with them.
- Merge rule: never hand-merge `apps/api/openapi.json` or `packages/api-client/src/generated.ts`. Take upstream's
  version, then run `cd apps/api && pnpm openapi` and `cd packages/api-client && pnpm generate`.
- File names follow the existing code style (`boardLabel.repo.ts`), not the kebab-case rule in `AGENTS.md`, which the
  code itself does not follow.

## Definitions

**Status.** Each list has one status: `todo`, `in_progress` or `done`. Stored in `ext_list_status`. A list with no
stored status falls back to its name, compared case-insensitively with surrounding and repeated whitespace removed:

| List name | Default status |
|---|---|
| done, closed, resolved, complete, completed, shipped, rejected, cancelled, canceled, won't do | `done` |
| in progress, doing, review, in review, under review, code review, testing, qa, blocked | `in_progress` |
| anything else | `todo` |

A card's status is the status of its current list. The dashboard shows "N boards use guessed statuses" when any board in
scope has a list without a stored status, linking to that board's status settings.

**Priority.** From card labels that are not deleted, named `Highest`, `High`, `Medium`, `Low` or `Lowest` (same
normalisation). Highest wins. No priority label means `none`.

**Accessible boards.** A new repo function `getAccessibleBoardIds(workspaceId, userId, isAdmin)` returns ids of boards
in the workspace with `type = 'regular'`, `isArchived = false`, `deletedAt IS NULL`, and, for non-admins, only boards
from `boardMemberRepo.getMemberBoardIds`, matching the boards page rule (visibility does not widen access). Every reporting query
filters on this set in SQL. A `boardPublicId` filter is resolved by intersecting with this set; anything else returns
404.

**Card scope.** Cards matching `activeCard` (not deleted, not archived) in non-deleted lists on accessible boards.

**Open card.** A card whose status is not `done`.

**Active assignee.** A card assignee whose workspace membership has `deletedAt IS NULL`. A card with no active assignee
is Unassigned.

**Time.** `dueDate` is stored without a time zone. "Now" and window bounds are computed in Node and passed into queries,
never `now()` in SQL. Overdue means `dueDate < now`.

## Metrics

| Metric | Rule |
|---|---|
| Completed (7 days) | Open-scope cards whose current list is `done` and whose entry into that list happened in the last 7 days. Entry time is the latest `card.updated.list` or `card.unarchived` activity with `toListId = card.listId`, else `card.createdAt` |
| Created (7 days) | Cards with `createdAt` in the last 7 days |
| Due soon | Open cards with `now <= dueDate < now + 7 days` |
| Overdue | Open cards with `dueDate < now` |
| Status overview | Card count per status |
| Priority breakdown | Open card count per priority, including `none` |
| Team workload | Per active workspace member with at least one card in scope: open cards and overdue cards. A card with two active assignees counts for both. Plus an Unassigned row |

"Updated (7 days)" is dropped: create, duplicate and copy write several activity rows at once, so the count is
misleading.

## Data

Schema in `packages/db/src/ext/schema.ts`, outside `src/schema`, so upstream's drizzle config and migration journal never
see it. Separate config `packages/db/drizzle.ext.config.ts` with `out: "./migrations-ext"` and migrations table
`__drizzle_migrations_ext`. Queries use the core query builder in `packages/db/src/ext/reporting.repo.ts`, so no
`schema/index.ts` export is needed.

Table `ext_list_status`, with `.enableRLS()`:

| Column | Type | Notes |
|---|---|---|
| `listId` | bigint, PK | FK `list.id`, on delete cascade |
| `status` | varchar(20), not null | validated by Zod, no pg enum, so new statuses need no `ALTER TYPE` |
| `updatedAt` | timestamp | default now |
| `updatedBy` | uuid | FK `user.id`, on delete set null |

The extension migration also inserts `reports` into `workspace_slugs` as reserved, so no workspace can take the slug the
`/reports` page uses.

## API

Module `apps/api/src/modules/ext-reporting/`, Swagger tag `Extended Reports`. Routes follow upstream nesting.

| Method and path | Purpose | Permission |
|---|---|---|
| `GET /workspaces/:workspacePublicId/reports/summary?boardPublicId=` | Tiles, status, priority, workload, guessed-status boards, and every accessible board (for the board filter) | `board:view` and `card:view` on the workspace |
| `GET /workspaces/:workspacePublicId/reports/activity?boardPublicId=&limit=` | Recent activity, newest first, limit 1 to 100 (default 30) | same |
| `GET /workspaces/:workspacePublicId/reports/cards?...` | Cards for the work page, see below | same |
| `GET /boards/:boardPublicId/list-statuses` | Board lists with status and `isDefault` | `list:view` on the board's workspace plus board access |
| `PUT /boards/:boardPublicId/list-statuses` | Body `{ items: [{ listPublicId, status }] }` | `board:edit` on the board's workspace plus board access |

Cards query parameters: `boardPublicId`, `assignee` (member public ID, `me` or `unassigned`), `status` (default: all
except `done`), `priority`, `due` (`overdue`, `week`, `none`), `sort` (`due` or `priority`, default `due`). Returns at
most 500 rows in a stable order with `total` and `truncated`.

List-status rules: the board must not be deleted or a template; lists are resolved with `boardId` and
`deletedAt IS NULL` in one query; duplicate `listPublicId`s are rejected by Zod with 400; any list not on the board
returns 400; writes are an upsert.

Activity items return: actor name and avatar, activity type, timestamp, card title and public ID, and the board name and
slug from the card's current list. List names (moves) and label names are returned only when that list's or label's
board is accessible, otherwise null. Never returned: comment text, descriptions, checklist titles, `sourceBoardId`.

Workload rows and activity items return member public ID, name and avatar. Reports never return email addresses.

Implementation notes: wrap results in `toJson`, map raw SQL counts with `.mapWith(Number)`, declare every response with
`ZodResponse`.

## Generated client

A second orval target filtered on the `Extended Reports` tag writes `packages/api-client/src/ext.generated.ts`, exported as
`@kan/api-client/ext-hooks`. The main target excludes that tag, so upstream's `generated.ts` stays identical.

## Web

| Route | View | Contents |
|---|---|---|
| `/reports` | `views/ext-reports/dashboard` | Board filter, tiles (Overdue, Due soon, Completed, Created), status donut, priority bars, team workload, recent activity, guessed-status notice |
| `/reports/work` | `views/ext-reports/work` | Card table: board, list, status, priority, assignees, due date. Filters and sort in the URL. "Assigned to me" toggle. Rows link to `/cards/:publicId` |

Every tile, chart segment and workload row links to `/reports/work` with matching filters. Every widget has loading,
empty and error states. Queries stay disabled until `useWorkspace().workspace.publicId` is set. Charts are SVG and
Tailwind, no new dependencies. Pages follow `pages/members/index.tsx` (`getDashboardLayout`, `Popup`).

Board status mapping: `ListStatusModal` with a To Do / In Progress / Done select per list, preselecting the guess.
Opened from `BoardDropdown`, shown only when `canEditBoard`.

Strings use Lingui `t`. A production build is checked before merge: if un-extracted strings render as hash IDs, run
extract and compile for `en` and accept the catalogue diff.

## Upstream touchpoints

1. `apps/api/src/app.module.ts`: register the module.
2. `apps/api/src/main.ts` and `packages/db/src/client.ts` (PGLite fallback): also run extension migrations.
3. `packages/db/package.json` and root `package.json`: `migrate:ext`, included in `db:migrate`.
4. `apps/web/Dockerfile` migrate stage: run extension migrations.
5. `packages/api-client/orval.config.ts` and `package.json` exports: extension target.
6. `apps/web/src/components/SideNavigation.tsx`: "Reports" item, shortcut `G R`, light and dark icons.
7. `apps/web/src/views/board/components/BoardDropdown.tsx` and `views/board/index.tsx`: menu item and modal mount.
8. `apps/api/openapi.json`: regenerated.

## Tests

- Rules: status defaults, priority resolution.
- Service: permission checks called; `boardPublicId` from another workspace returns 404; duplicate list IDs return 400;
  lists from another board return 400; template boards rejected.
- Repo, against PGLite: card moved off a private board does not expose that board's list or label names; Completed
  counts a card created in a done list, unarchived into a done list and moved into one, and ignores a card moved out;
  a removed assignee counts as Unassigned.
- Manual check in the running app with a seeded board.

import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import type { AccessibleBoard } from "@kan/db/ext/reporting.repo";
import * as reportingRepo from "@kan/db/ext/reporting.repo";
import * as boardRepo from "@kan/db/repository/board.repo";
import * as permissionRepo from "@kan/db/repository/permission.repo";
import * as workspaceRepo from "@kan/db/repository/workspace.repo";
import {
  assertBoardAccess,
  assertPermission,
} from "@kan/server/utils/permissions";

import type { ListStatus, Priority } from "./reporting.rules.js";
import { db } from "../../common/session.util.js";
import { PRIORITIES, resolveListStatus, resolvePriority } from "./reporting.rules.js";

const DAY_MS = 24 * 60 * 60 * 1000;
const WINDOW_DAYS = 7;
const CARD_LIMIT = 500;

interface Person {
  publicId: string;
  name: string | null;
  image: string | null;
}

interface EnrichedCard {
  id: number;
  publicId: string;
  title: string;
  dueDate: Date | null;
  createdAt: Date;
  listId: number;
  listName: string;
  status: ListStatus;
  priority: Priority;
  board: AccessibleBoard;
  assignees: Person[];
}

const boardRef = (board: AccessibleBoard) => ({
  publicId: board.publicId,
  name: board.name,
  slug: board.slug,
});

@Injectable()
export class ReportingService {
  private async resolveScope(input: {
    workspacePublicId: string;
    boardPublicId?: string;
    userId: string;
  }) {
    const workspace = await workspaceRepo.getByPublicId(
      db,
      input.workspacePublicId,
    );
    if (!workspace || workspace.deletedAt)
      throw new NotFoundException("Workspace not found");

    await assertPermission(db, input.userId, workspace.id, "board:view");
    await assertPermission(db, input.userId, workspace.id, "card:view");

    const member = await permissionRepo.getMemberWithRole(
      db,
      input.userId,
      workspace.id,
    );
    if (!member) throw new NotFoundException("Workspace not found");

    const accessible = await reportingRepo.getAccessibleBoards(db, {
      workspaceId: workspace.id,
      userId: input.userId,
      isWorkspaceAdmin: member.role === "admin",
    });

    if (input.boardPublicId) {
      const board = accessible.find((b) => b.publicId === input.boardPublicId);
      if (!board) throw new NotFoundException("Board not found");
      return { member, accessible, inScope: [board] };
    }

    return { member, accessible, inScope: accessible };
  }

  private async loadCards(boards: AccessibleBoard[]): Promise<EnrichedCard[]> {
    const boardById = new Map(boards.map((b) => [b.id, b]));
    const rows = await reportingRepo.getScopedCards(db, [...boardById.keys()]);
    const cardIds = rows.map((r) => r.id);

    const [labelRows, assigneeRows] = await Promise.all([
      reportingRepo.getCardLabelNames(db, cardIds),
      reportingRepo.getCardAssignees(db, cardIds),
    ]);

    const labelsByCard = new Map<number, string[]>();
    for (const row of labelRows) {
      const names = labelsByCard.get(row.cardId) ?? [];
      names.push(row.name);
      labelsByCard.set(row.cardId, names);
    }

    const assigneesByCard = new Map<number, Person[]>();
    for (const row of assigneeRows) {
      const people = assigneesByCard.get(row.cardId) ?? [];
      people.push({
        publicId: row.memberPublicId,
        name: row.userName,
        image: row.userImage,
      });
      assigneesByCard.set(row.cardId, people);
    }

    return rows.flatMap((row) => {
      const board = boardById.get(row.boardId);
      if (!board) return [];
      return [
        {
          id: row.id,
          publicId: row.publicId,
          title: row.title,
          dueDate: row.dueDate,
          createdAt: row.createdAt,
          listId: row.listId,
          listName: row.listName,
          status: resolveListStatus(
            row.listName,
            row.storedStatus as ListStatus | null,
          ).status,
          priority: resolvePriority(labelsByCard.get(row.id) ?? []),
          board,
          assignees: assigneesByCard.get(row.id) ?? [],
        },
      ];
    });
  }

  async summary(input: {
    workspacePublicId: string;
    boardPublicId?: string;
    userId: string;
  }) {
    const { accessible, inScope } = await this.resolveScope(input);
    const cards = await this.loadCards(inScope);

    const now = new Date();
    const windowStart = new Date(now.getTime() - WINDOW_DAYS * DAY_MS);
    const windowEnd = new Date(now.getTime() + WINDOW_DAYS * DAY_MS);

    const doneCards = cards.filter((c) => c.status === "done");
    const entryTimes = new Map(
      (
        await reportingRepo.getCurrentListEntryTimes(
          db,
          doneCards.map((c) => c.id),
        )
      ).map((row) => [row.cardId, row.enteredAt]),
    );

    const tiles = { overdue: 0, dueSoon: 0, completed: 0, created: 0 };
    const status = { todo: 0, in_progress: 0, done: 0 };
    const priority = Object.fromEntries(PRIORITIES.map((p) => [p, 0])) as Record<
      Priority,
      number
    >;
    const workload = new Map<
      string,
      { member: Person | null; open: number; overdue: number }
    >();

    for (const card of cards) {
      status[card.status] += 1;
      if (card.createdAt >= windowStart) tiles.created += 1;

      if (card.status === "done") {
        const enteredAt = entryTimes.get(card.id) ?? card.createdAt;
        if (enteredAt >= windowStart) tiles.completed += 1;
        continue;
      }

      priority[card.priority] += 1;
      const isOverdue = !!card.dueDate && card.dueDate < now;
      if (isOverdue) tiles.overdue += 1;
      if (card.dueDate && card.dueDate >= now && card.dueDate < windowEnd)
        tiles.dueSoon += 1;

      const owners = card.assignees.length ? card.assignees : [null];
      for (const owner of owners) {
        const key = owner?.publicId ?? "unassigned";
        const row = workload.get(key) ?? { member: owner, open: 0, overdue: 0 };
        row.open += 1;
        if (isOverdue) row.overdue += 1;
        workload.set(key, row);
      }
    }

    const listRows = await reportingRepo.getBoardListsWithStoredStatus(
      db,
      inScope.map((b) => b.id),
    );
    const guessedBoardIds = new Set(
      listRows.filter((row) => !row.storedStatus).map((row) => row.boardId),
    );

    return {
      generatedAt: now.toISOString(),
      boards: accessible.map(boardRef),
      tiles,
      status,
      priority,
      workload: [...workload.values()].sort((a, b) => {
        if (!a.member) return -1;
        if (!b.member) return 1;
        return b.open - a.open;
      }),
      guessedStatusBoards: inScope
        .filter((b) => guessedBoardIds.has(b.id))
        .map(boardRef),
    };
  }

  async activity(input: {
    workspacePublicId: string;
    boardPublicId?: string;
    limit: number;
    userId: string;
  }) {
    const { accessible, inScope } = await this.resolveScope(input);
    const boardById = new Map(inScope.map((b) => [b.id, b]));
    const accessibleIds = new Set(accessible.map((b) => b.id));

    const rows = await reportingRepo.getRecentActivity(db, {
      boardIds: [...boardById.keys()],
      limit: input.limit,
    });

    const listIds = new Set<number>();
    const labelIds = new Set<number>();
    for (const row of rows) {
      if (row.fromListId) listIds.add(row.fromListId);
      if (row.toListId) listIds.add(row.toListId);
      if (row.labelId) labelIds.add(row.labelId);
    }
    const [listRows, labelRows] = await Promise.all([
      reportingRepo.getListsByIds(db, [...listIds]),
      reportingRepo.getLabelsByIds(db, [...labelIds]),
    ]);
    // History can point at lists and labels on boards the viewer cannot open; hide those names.
    const visibleName = (
      rowsById: { id: number; name: string; boardId: number }[],
    ) => {
      const map = new Map(
        rowsById
          .filter((r) => accessibleIds.has(r.boardId))
          .map((r) => [r.id, r.name]),
      );
      return (id: number | null) => (id ? (map.get(id) ?? null) : null);
    };
    const listName = visibleName(listRows);
    const labelName = visibleName(labelRows);

    return rows.flatMap((row) => {
      const board = boardById.get(row.boardId);
      if (!board) return [];
      return [
        {
          publicId: row.publicId,
          type: row.type,
          createdAt: row.createdAt.toISOString(),
          actor: { name: row.actorName, image: row.actorImage },
          card: { publicId: row.cardPublicId, title: row.cardTitle },
          board: boardRef(board),
          fromListName: listName(row.fromListId),
          toListName: listName(row.toListId),
          labelName: labelName(row.labelId),
        },
      ];
    });
  }

  async cards(input: {
    workspacePublicId: string;
    boardPublicId?: string;
    assignee?: string;
    status?: ListStatus;
    priority?: Priority;
    due?: "overdue" | "week" | "none";
    sort: "due" | "priority";
    userId: string;
  }) {
    const { member, inScope } = await this.resolveScope(input);
    let cards = await this.loadCards(inScope);

    const now = new Date();
    const windowEnd = new Date(now.getTime() + WINDOW_DAYS * DAY_MS);

    const assigneeId =
      input.assignee === "me" ? member.publicId : input.assignee;

    cards = cards.filter((card) => {
      if (input.status ? card.status !== input.status : card.status === "done")
        return false;
      if (input.priority && card.priority !== input.priority) return false;
      if (assigneeId === "unassigned" && card.assignees.length) return false;
      if (
        assigneeId &&
        assigneeId !== "unassigned" &&
        !card.assignees.some((a) => a.publicId === assigneeId)
      )
        return false;
      if (input.due === "none" && card.dueDate) return false;
      if (input.due === "overdue" && !(card.dueDate && card.dueDate < now))
        return false;
      if (
        input.due === "week" &&
        !(card.dueDate && card.dueDate >= now && card.dueDate < windowEnd)
      )
        return false;
      return true;
    });

    const rank = (p: Priority) => PRIORITIES.indexOf(p);
    const dueValue = (d: Date | null) => d?.getTime() ?? Number.MAX_SAFE_INTEGER;
    cards.sort((a, b) => {
      const primary =
        input.sort === "priority"
          ? rank(a.priority) - rank(b.priority) ||
            dueValue(a.dueDate) - dueValue(b.dueDate)
          : dueValue(a.dueDate) - dueValue(b.dueDate) ||
            rank(a.priority) - rank(b.priority);
      return primary || a.publicId.localeCompare(b.publicId);
    });

    const items = cards.slice(0, CARD_LIMIT).map((card) => ({
      publicId: card.publicId,
      title: card.title,
      dueDate: card.dueDate?.toISOString() ?? null,
      overdue: !!card.dueDate && card.dueDate < now && card.status !== "done",
      status: card.status,
      priority: card.priority,
      listName: card.listName,
      board: boardRef(card.board),
      assignees: card.assignees,
    }));

    return { total: cards.length, truncated: cards.length > CARD_LIMIT, items };
  }

  private async resolveBoard(boardPublicId: string, userId: string) {
    const board = await boardRepo.getWorkspaceAndBoardIdByBoardPublicId(
      db,
      boardPublicId,
    );
    if (!board || board.deletedAt || board.type !== "regular")
      throw new NotFoundException("Board not found");
    await assertBoardAccess(db, userId, board);
    return board;
  }

  async getListStatuses(input: { boardPublicId: string; userId: string }) {
    const board = await this.resolveBoard(input.boardPublicId, input.userId);
    await assertPermission(db, input.userId, board.workspaceId, "list:view");

    const rows = await reportingRepo.getBoardListsWithStatus(db, board.id);
    return {
      items: rows.map((row) => ({
        publicId: row.publicId,
        name: row.name,
        ...resolveListStatus(row.name, row.storedStatus as ListStatus | null),
      })),
    };
  }

  async updateListStatuses(input: {
    boardPublicId: string;
    items: { listPublicId: string; status: ListStatus }[];
    userId: string;
  }) {
    const board = await this.resolveBoard(input.boardPublicId, input.userId);
    await assertPermission(db, input.userId, board.workspaceId, "board:edit");

    const rows = await reportingRepo.getBoardListsWithStatus(db, board.id);
    const idByPublicId = new Map(rows.map((r) => [r.publicId, r.id]));

    const items = input.items.map((item) => {
      const listId = idByPublicId.get(item.listPublicId);
      if (!listId)
        throw new BadRequestException(
          `List ${item.listPublicId} is not on this board`,
        );
      return { listId, status: item.status };
    });

    await reportingRepo.upsertListStatuses(db, {
      items,
      userId: input.userId,
    });

    return this.getListStatuses(input);
  }
}

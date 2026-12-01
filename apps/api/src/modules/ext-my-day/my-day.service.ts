import { HttpException, Injectable, NotFoundException } from "@nestjs/common";

import type { ListStatus } from "@kan/shared/ext";
import * as myDayRepo from "@kan/db/ext/myDay.repo";
import * as reportingRepo from "@kan/db/ext/reporting.repo";
import { resolveListStatus, resolvePriority } from "@kan/shared/ext";

import { db } from "../../common/session.util.js";
import { resolveScope } from "../ext-reporting/scope.js";
import { assertDayInWindow, shiftDay } from "./day.js";

const isActive = (row: {
  deletedAt: Date | null;
  archivedAt: Date | null;
  listDeletedAt: Date | null;
}) => !row.deletedAt && !row.archivedAt && !row.listDeletedAt;

@Injectable()
export class MyDayService {
  async list(input: {
    workspacePublicId: string;
    day: string;
    userId: string;
  }) {
    assertDayInWindow(input.day, new Date());
    const { accessible } = await resolveScope(input);
    const boardById = new Map(accessible.map((b) => [b.id, b]));

    const rows = (
      await myDayRepo.getPinnedCards(db, {
        userId: input.userId,
        day: input.day,
        boardIds: [...boardById.keys()],
      })
    ).filter(isActive);

    const labelsByCard = new Map<number, string[]>();
    const labelRows = await reportingRepo.getCardLabelNames(
      db,
      rows.map((r) => r.id),
    );
    for (const row of labelRows) {
      labelsByCard.set(row.cardId, [
        ...(labelsByCard.get(row.cardId) ?? []),
        row.name,
      ]);
    }

    return {
      items: rows.flatMap((row) => {
        const board = boardById.get(row.boardId);
        if (!board) return [];
        return [
          {
            card: {
              publicId: row.publicId,
              title: row.title,
              dueDate: row.dueDate?.toISOString() ?? null,
            },
            board: {
              publicId: board.publicId,
              name: board.name,
              slug: board.slug,
            },
            list: { publicId: row.listPublicId, name: row.listName },
            status: resolveListStatus(
              row.listName,
              row.storedStatus as ListStatus | null,
            ).status,
            priority: resolvePriority(labelsByCard.get(row.id) ?? []),
          },
        ];
      }),
    };
  }

  async pin(input: { cardPublicId: string; day: string; userId: string }) {
    assertDayInWindow(input.day, new Date());
    const notFound = new NotFoundException("Card not found");

    const card = await myDayRepo.getCardForPin(db, input.cardPublicId);
    if (!card || !isActive(card)) throw notFound;

    // Any access failure is a 404 so the response never confirms the card exists.
    let accessible;
    try {
      ({ accessible } = await resolveScope({
        workspacePublicId: card.workspacePublicId,
        userId: input.userId,
      }));
    } catch (error) {
      if (error instanceof HttpException) throw notFound;
      throw error;
    }
    if (!accessible.some((b) => b.id === card.boardId)) throw notFound;

    await myDayRepo.pinCard(db, {
      userId: input.userId,
      cardId: card.id,
      day: input.day,
      pruneBefore: shiftDay(input.day, -1),
    });
  }

  async unpin(input: { cardPublicId: string; day: string; userId: string }) {
    assertDayInWindow(input.day, new Date());
    await myDayRepo.unpinCard(db, input);
  }
}

import { t } from "@lingui/core/macro";
import { useMutation } from "@tanstack/react-query";

import { toggleCardMember } from "@kan/api-client/hooks";

import type { BoardQueryParams } from "~/utils/boardCache";
import type { BoardCard } from "~/views/board/types";
import { usePopup } from "~/providers/popup";
import { useBoardCache } from "~/utils/boardCache";
import { useCardCache } from "~/utils/cardCache";
import { invalidateCard } from "~/utils/cardInvalidation";
import { updateCardOnBoard } from "~/views/board/boardUpdates";
import { reassignSteps, UNASSIGNED_COLUMN } from "./people";

type CardMember = BoardCard["members"][number];

export interface ReassignInput {
  cardPublicId: string;
  cardMemberPublicIds: string[];
  from: string;
  to: string;
  target: CardMember | null;
}

class AssigneesChangedError extends Error {}

export function useReassignCard(queryParams: BoardQueryParams) {
  const boardCache = useBoardCache();
  const cardCache = useCardCache();
  const { showPopup } = usePopup();

  return useMutation({
    // Both toggles run in one mutation, so the board never refetches between them.
    mutationFn: async (input: ReassignInput) => {
      const steps = reassignSteps(
        input.cardMemberPublicIds,
        input.from,
        input.to,
      );
      for (const step of steps) {
        const res = await toggleCardMember(
          input.cardPublicId,
          step.memberPublicId,
        );
        if (res.data.newMember !== step.expectNewMember)
          throw new AssigneesChangedError();
      }
    },
    onMutate: async ({ cardPublicId, from, to, target }) => {
      await boardCache.cancel(queryParams.boardPublicId);
      boardCache.setData(
        queryParams,
        (board) =>
          board &&
          updateCardOnBoard(board, cardPublicId, (card) => {
            const kept = card.members.filter(
              (member) => member.publicId !== from,
            );
            const add =
              to !== UNASSIGNED_COLUMN &&
              target &&
              !kept.some((member) => member.publicId === to);
            return { ...card, members: add ? [...kept, target] : kept };
          }),
      );
    },
    // A write may already have succeeded, so refetch instead of restoring a snapshot.
    onError: (error) =>
      showPopup({
        header: t`Unable to reassign card`,
        message:
          error instanceof AssigneesChangedError
            ? t`Someone else changed this card's assignees. The board has been refreshed.`
            : t`Please try again later, or contact customer support.`,
        icon: "error",
      }),
    onSettled: (_data, _error, { cardPublicId }) =>
      Promise.all([
        invalidateCard(cardCache, cardPublicId),
        boardCache.invalidate(queryParams.boardPublicId),
      ]),
  });
}

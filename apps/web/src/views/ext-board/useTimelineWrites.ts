import { t } from "@lingui/core/macro";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import {
  getGetBoardScheduleQueryKey,
  getGetCardStartDateQueryKey,
  updateCardStartDate,
} from "@kan/api-client/ext-hooks";

import type { CardDates, DateWrite } from "./timeline";
import { usePopup } from "~/providers/popup";
import { useBoardCache } from "~/utils/boardCache";
import { useCardCache } from "~/utils/cardCache";
import { invalidateCard } from "~/utils/cardInvalidation";
import { updateCardFromInput } from "~/utils/cardMutations";

export interface TimelineWriteInput {
  cardPublicId: string;
  writes: DateWrite[];
  // Shown on the bar until the board and schedule refetch.
  next: CardDates;
}

const write = (
  cardPublicId: string,
  field: DateWrite["field"],
  value: Date | null,
) =>
  field === "due"
    ? updateCardFromInput({ cardPublicId, dueDate: value })
    : updateCardStartDate(cardPublicId, {
        startDate: value?.toISOString() ?? null,
      });

export function useTimelineWrites(boardPublicId: string) {
  const queryClient = useQueryClient();
  const boardCache = useBoardCache();
  const cardCache = useCardCache();
  const { showPopup } = usePopup();

  return useMutation({
    mutationFn: async ({ cardPublicId, writes }: TimelineWriteInput) => {
      const done: DateWrite[] = [];
      try {
        for (const step of writes) {
          await write(cardPublicId, step.field, step.value);
          done.push(step);
        }
      } catch (error) {
        // Put back what already went through, so the card is never left half moved.
        for (const step of done.reverse())
          await write(cardPublicId, step.field, step.previous).catch(
            () => undefined,
          );
        throw error;
      }
    },
    onError: (error) =>
      showPopup({
        header: t`Unable to update dates`,
        message:
          (error as { status?: number }).status === 400
            ? t`Start date must be on or before the due date`
            : t`Please try again later, or contact customer support.`,
        icon: "error",
      }),
    onSettled: (_data, _error, { cardPublicId }) =>
      Promise.all([
        boardCache.invalidate(boardPublicId),
        queryClient.invalidateQueries({
          queryKey: getGetBoardScheduleQueryKey(boardPublicId),
        }),
        queryClient.invalidateQueries({
          queryKey: getGetCardStartDateQueryKey(cardPublicId),
        }),
        invalidateCard(cardCache, cardPublicId),
      ]),
  });
}

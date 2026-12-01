import { t } from "@lingui/core/macro";
import * as ContextMenu from "@radix-ui/react-context-menu";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { HiCheck, HiChevronRight, HiOutlineTrophy } from "react-icons/hi2";
import { twMerge } from "tailwind-merge";

import {
  getGetBoardGoalsQueryKey,
  linkGoalCard,
  unlinkGoalCard,
  useGetBoardGoals,
} from "@kan/api-client/ext-hooks";

import {
  menuIconClass as iconClass,
  menuItemClass as itemClass,
  menuContentClass,
} from "~/components/menuStyles";
import { usePopup } from "~/providers/popup";
import { isPlaceholderPublicId } from "~/utils/helpers";

export function GoalMenuItem({
  cardPublicId,
  boardPublicId,
  isTemplate,
  canEdit,
}: {
  cardPublicId: string;
  boardPublicId: string;
  isTemplate: boolean;
  canEdit: boolean;
}) {
  const queryClient = useQueryClient();
  const { showPopup } = usePopup();
  // Boards that never use goals make no request: the query starts on first open.
  const [opened, setOpened] = useState(false);
  const goals = useGetBoardGoals(boardPublicId, {
    query: { enabled: opened, select: (res) => res.data.goals },
  });

  if (!canEdit || isTemplate || isPlaceholderPublicId(cardPublicId))
    return null;

  const toggle = async (goalPublicId: string, linked: boolean) => {
    try {
      if (linked) await unlinkGoalCard(goalPublicId, cardPublicId);
      else await linkGoalCard(goalPublicId, cardPublicId);
    } catch {
      showPopup({
        header: t`Unable to update goal`,
        message: t`Please try again later, or contact customer support.`,
        icon: "error",
      });
    } finally {
      await queryClient.invalidateQueries({
        queryKey: getGetBoardGoalsQueryKey(boardPublicId),
      });
    }
  };

  return (
    <ContextMenu.Sub onOpenChange={(open) => open && setOpened(true)}>
      <ContextMenu.SubTrigger className={itemClass}>
        <HiOutlineTrophy className={iconClass} />
        {t`Link to goal`}
        <HiChevronRight className="ml-auto h-3 w-3 text-light-900 dark:text-dark-900" />
      </ContextMenu.SubTrigger>
      <ContextMenu.Portal>
        <ContextMenu.SubContent
          className={twMerge(menuContentClass, "max-h-80")}
          collisionPadding={8}
          sideOffset={4}
        >
          {goals.isPending ? (
            <div className="space-y-1 p-1" aria-busy="true">
              <div className="h-5 animate-pulse rounded bg-light-200 dark:bg-dark-400" />
              <div className="h-5 animate-pulse rounded bg-light-200 dark:bg-dark-400" />
            </div>
          ) : goals.isError ? (
            <p className="px-2.5 py-1.5 text-xs text-light-900 dark:text-dark-900">
              {t`Unable to load goals`}
            </p>
          ) : goals.data.length === 0 ? (
            <p className="px-2.5 py-1.5 text-xs text-light-900 dark:text-dark-900">
              {t`No goals yet`}
            </p>
          ) : (
            goals.data.map((goal) => {
              const linked = goal.cards.some(
                (card) => card.publicId === cardPublicId,
              );
              return (
                <ContextMenu.CheckboxItem
                  key={goal.publicId}
                  checked={linked}
                  className={itemClass}
                  // Stays open, to link several.
                  onSelect={(event) => {
                    event.preventDefault();
                    void toggle(goal.publicId, linked);
                  }}
                >
                  <span className="truncate">{goal.name}</span>
                  <ContextMenu.ItemIndicator className="ml-auto">
                    <HiCheck className="h-3.5 w-3.5" />
                  </ContextMenu.ItemIndicator>
                </ContextMenu.CheckboxItem>
              );
            })
          )}
        </ContextMenu.SubContent>
      </ContextMenu.Portal>
    </ContextMenu.Sub>
  );
}

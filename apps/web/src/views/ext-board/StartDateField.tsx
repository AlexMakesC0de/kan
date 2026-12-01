import { t } from "@lingui/core/macro";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { format, startOfDay } from "date-fns";
import { useMemo, useState } from "react";
import { HiMiniPlus, HiXMark } from "react-icons/hi2";

import {
  getGetBoardScheduleQueryKey,
  getGetCardStartDateQueryKey,
  updateCardStartDate,
  useGetCardStartDate,
} from "@kan/api-client/ext-hooks";

import DateSelector from "~/components/DateSelector";
import { usePopup } from "~/providers/popup";
import { useWorkspace } from "~/providers/workspace";

interface StartDateFieldProps {
  cardPublicId: string;
  boardPublicId: string | undefined;
  /** ISO string, as the API returns it. */
  dueDate: string | null | undefined;
  disabled?: boolean;
}

export function StartDateField({
  cardPublicId,
  boardPublicId,
  dueDate: dueDateIso,
  disabled = false,
}: StartDateFieldProps) {
  const { showPopup } = usePopup();
  const { workspace } = useWorkspace();
  const queryClient = useQueryClient();
  const [isOpen, setIsOpen] = useState(false);

  const query = useGetCardStartDate(cardPublicId, {
    query: {
      enabled: cardPublicId.length >= 12,
      select: (res) => res.data.startDate,
    },
  });
  const startDate = useMemo(
    () => (query.data ? new Date(query.data) : null),
    [query.data],
  );
  const [pending, setPending] = useState<Date | null>(null);

  const dueDate = dueDateIso ? new Date(dueDateIso) : null;
  const afterDue = !!startDate && !!dueDate && startDate > dueDate;

  const save = useMutation({
    mutationFn: (next: Date | null) =>
      updateCardStartDate(cardPublicId, {
        startDate: next?.toISOString() ?? null,
      }),
    onError: (error) =>
      showPopup({
        header: t`Unable to update start date`,
        message:
          (error as { status?: number }).status === 400
            ? t`Start date must be on or before the due date`
            : t`Please try again later, or contact customer support.`,
        icon: "error",
      }),
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({
          queryKey: getGetCardStartDateQueryKey(cardPublicId),
        }),
        boardPublicId &&
          queryClient.invalidateQueries({
            queryKey: getGetBoardScheduleQueryKey(boardPublicId),
          }),
      ]),
  });

  const commit = (next: Date | null) => {
    setIsOpen(false);
    if ((next?.getTime() ?? null) === (startDate?.getTime() ?? null)) return;
    if (next && dueDate && next > dueDate) {
      showPopup({
        header: t`Unable to update start date`,
        message: t`Start date must be on or before the due date`,
        icon: "error",
      });
      return;
    }
    save.mutate(next);
  };

  // An archived card has no start date endpoint; the row hides instead of erroring.
  if (query.isError) return null;

  const isLoading = query.isLoading;
  const shown = save.isPending ? save.variables : startDate;

  return (
    <div className="mb-4 flex w-full flex-row">
      <p className="my-2 mb-2 w-[100px] text-sm font-medium">{t`Start date`}</p>
      <div className="relative flex w-full items-center text-left">
        <button
          type="button"
          onClick={() => {
            if (disabled) return;
            setPending(startDate);
            setIsOpen(!isOpen);
          }}
          disabled={isLoading || disabled}
          className={`flex h-full w-full items-center rounded-[5px] border border-light-50 py-1 pl-2 text-left text-xs text-neutral-900 dark:border-dark-50 dark:text-dark-1000 ${disabled ? "cursor-not-allowed opacity-60" : "hover:border-light-300 hover:bg-light-200 dark:hover:border-dark-200 dark:hover:bg-dark-100"}`}
        >
          {isLoading ? (
            <div className="h-3 w-20 animate-pulse rounded bg-light-300 dark:bg-dark-300" />
          ) : shown ? (
            <span
              className={afterDue ? "text-red-600 dark:text-red-400" : ""}
              title={
                afterDue
                  ? t`The due date is now before the start date`
                  : undefined
              }
            >
              {format(shown, "MMM d, yyyy")}
            </span>
          ) : (
            <>
              <HiMiniPlus size={22} className="pr-2" />
              {t`Set start date`}
            </>
          )}
        </button>
        {shown && !disabled && !isLoading && (
          <button
            type="button"
            onClick={() => commit(null)}
            aria-label={t`Clear start date`}
            title={t`Clear start date`}
            className="absolute right-1 rounded p-1 text-light-800 hover:bg-light-200 dark:text-dark-800 dark:hover:bg-dark-100"
          >
            <HiXMark className="h-3.5 w-3.5" />
          </button>
        )}
        {isOpen && !disabled && (
          <>
            <div
              className="fixed inset-0 z-10"
              onClick={() => commit(pending)}
            />
            <div
              className="absolute top-full -left-8 z-20 mt-2 rounded-md border border-light-200 bg-light-50 shadow-lg dark:border-dark-200 dark:bg-dark-100"
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
            >
              <DateSelector
                selectedDate={pending ?? undefined}
                onDateSelect={(date) =>
                  setPending(date ? startOfDay(date) : null)
                }
                weekStartsOn={workspace.weekStartDay}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}

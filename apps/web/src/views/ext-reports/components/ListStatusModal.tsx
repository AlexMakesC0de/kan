import { t } from "@lingui/core/macro";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import {
  getGetListStatusesQueryKey,
  useGetListStatuses,
  useUpdateListStatuses,
} from "@kan/api-client/ext-hooks";

import type { ListStatus } from "../shared";
import Button from "~/components/Button";
import Modal from "~/components/modal";
import { useModal } from "~/providers/modal";
import { usePopup } from "~/providers/popup";
import { STATUS_ORDER, statusLabel } from "../shared";

export const LIST_STATUS_MODAL = "EXT_LIST_STATUSES";

export function ListStatusModal({ boardPublicId }: { boardPublicId: string }) {
  const { isOpen, modalContentType, closeModal } = useModal();
  const { showPopup } = usePopup();
  const queryClient = useQueryClient();
  const visible = isOpen && modalContentType === LIST_STATUS_MODAL;

  const { data, isPending, isError } = useGetListStatuses(boardPublicId, {
    query: { enabled: visible && !!boardPublicId, select: (res) => res.data },
  });
  const items = data && "items" in data ? data.items : undefined;

  // Only edits are kept here; untouched lists keep their current status.
  const [draft, setDraft] = useState<Record<string, ListStatus>>({});

  const update = useUpdateListStatuses({
    mutation: {
      onSuccess: async () => {
        await queryClient.invalidateQueries({
          queryKey: getGetListStatusesQueryKey(boardPublicId),
        });
        showPopup({
          header: t`Report statuses saved`,
          message: t`Reports now use these statuses for this board.`,
          icon: "success",
        });
        setDraft({});
        closeModal();
      },
      onError: () =>
        showPopup({
          header: t`Unable to save report statuses`,
          message: t`Please try again.`,
          icon: "error",
        }),
    },
  });

  const save = () =>
    update.mutate({
      boardPublicId,
      data: {
        items: (items ?? []).map((item) => ({
          listPublicId: item.publicId,
          status: draft[item.publicId] ?? item.status,
        })),
      },
    });

  let body;
  if (isPending)
    body = (
      <div className="space-y-2">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-8 animate-pulse rounded bg-light-200 dark:bg-dark-200"
          />
        ))}
      </div>
    );
  else if (isError || !items)
    body = (
      <p className="text-sm text-red-600 dark:text-red-400">
        {t`Could not load the lists. Close this and try again.`}
      </p>
    );
  else if (items.length === 0)
    body = (
      <p className="text-sm text-light-900 dark:text-dark-900">
        {t`This board has no lists yet.`}
      </p>
    );
  else
    body = (
      <ul className="max-h-80 space-y-2 overflow-y-auto">
        {items.map((item) => (
          <li
            key={item.publicId}
            className="flex items-center justify-between gap-3"
          >
            <span className="min-w-0 truncate text-sm text-neutral-900 dark:text-dark-1000">
              {item.name}
              {item.isDefault && (
                <span className="ml-2 text-xs text-light-900 dark:text-dark-900">
                  {t`(guessed)`}
                </span>
              )}
            </span>
            <select
              aria-label={t`Status for ${item.name}`}
              value={draft[item.publicId] ?? item.status}
              onChange={(e) =>
                setDraft((d) => ({
                  ...d,
                  [item.publicId]: e.target.value as ListStatus,
                }))
              }
              className="rounded-md border border-light-300 bg-light-50 px-2 py-1 text-sm text-neutral-900 dark:border-dark-300 dark:bg-dark-200 dark:text-dark-1000"
            >
              {STATUS_ORDER.map((s) => (
                <option key={s} value={s}>
                  {statusLabel(s)}
                </option>
              ))}
            </select>
          </li>
        ))}
      </ul>
    );

  return (
    <Modal modalSize="sm" isVisible={visible}>
      <div className="p-5">
        <h2 className="text-sm font-semibold text-neutral-900 dark:text-dark-1000">
          {t`Report statuses`}
        </h2>
        <p className="mt-1 mb-4 text-xs text-light-900 dark:text-dark-900">
          {t`Choose what each list means in reports. Cards in Done lists count as completed and are never overdue.`}
        </p>
        {body}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" size="sm" onClick={closeModal}>
            {t`Cancel`}
          </Button>
          <Button
            size="sm"
            onClick={save}
            isLoading={update.isPending}
            disabled={!items || items.length === 0}
          >
            {t`Save`}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

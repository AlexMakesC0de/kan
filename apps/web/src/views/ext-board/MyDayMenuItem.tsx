import { t } from "@lingui/core/macro";
import * as ContextMenu from "@radix-ui/react-context-menu";
import { HiOutlineSun } from "react-icons/hi2";

import { useAddToMyDay } from "@kan/api-client/ext-hooks";

import {
  menuIconClass as iconClass,
  menuItemClass as itemClass,
} from "~/components/menuStyles";
import { usePopup } from "~/providers/popup";
import { isPlaceholderPublicId } from "~/utils/helpers";
import { localDay } from "~/views/ext-my-day/groups";

// Pinning is idempotent, so the menu always offers it; unpinning lives on /my-day.
export function MyDayMenuItem({
  cardPublicId,
  isTemplate,
}: {
  cardPublicId: string;
  isTemplate: boolean;
}) {
  const { showPopup } = usePopup();
  const add = useAddToMyDay({
    mutation: {
      onSuccess: () =>
        showPopup({
          header: t`Added to My Day`,
          message: t`Find it on the My Day page today.`,
          icon: "success",
        }),
      onError: () =>
        showPopup({
          header: t`Could not add to My Day`,
          message: t`Please try again.`,
          icon: "error",
        }),
    },
  });

  if (isTemplate || isPlaceholderPublicId(cardPublicId)) return null;

  return (
    <ContextMenu.Item
      className={itemClass}
      onSelect={() =>
        add.mutate({ cardPublicId, params: { day: localDay(new Date()) } })
      }
    >
      <HiOutlineSun className={iconClass} />
      {t`Add to My Day`}
    </ContextMenu.Item>
  );
}

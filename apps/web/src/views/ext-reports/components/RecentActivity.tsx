import Link from "next/link";
import { t } from "@lingui/core/macro";
import { formatDistanceToNow } from "date-fns";

import { useGetReportActivity } from "@kan/api-client/ext-hooks";

import Avatar from "~/components/Avatar";
import { getAvatarUrl } from "~/utils/helpers";
import { Panel, PanelState } from "../shared";

interface ActivityItem {
  type: string;
  fromListName: string | null;
  toListName: string | null;
  labelName: string | null;
}

const describe = (item: ActivityItem): string => {
  switch (item.type) {
    case "card.created":
      return t`created`;
    case "card.updated.title":
      return t`renamed`;
    case "card.updated.description":
      return t`edited the description of`;
    case "card.updated.list":
      return item.toListName ? t`moved to ${item.toListName}` : t`moved`;
    case "card.updated.label.added":
      return item.labelName
        ? t`added label ${item.labelName} to`
        : t`added a label to`;
    case "card.updated.label.removed":
      return item.labelName
        ? t`removed label ${item.labelName} from`
        : t`removed a label from`;
    case "card.updated.member.added":
      return t`assigned someone to`;
    case "card.updated.member.removed":
      return t`unassigned someone from`;
    case "card.updated.comment.added":
      return t`commented on`;
    case "card.updated.dueDate.added":
    case "card.updated.dueDate.updated":
      return t`set the due date of`;
    case "card.updated.dueDate.removed":
      return t`removed the due date of`;
    case "card.archived":
      return t`archived`;
    case "card.unarchived":
      return t`restored`;
    default:
      return item.type.includes("checklist")
        ? t`updated the checklist on`
        : t`updated`;
  }
};

export function RecentActivity({
  workspacePublicId,
  boardPublicId,
}: {
  workspacePublicId: string;
  boardPublicId: string | undefined;
}) {
  const { data, isPending, isError } = useGetReportActivity(
    workspacePublicId,
    { boardPublicId, limit: 30 },
    {
      query: {
        enabled: workspacePublicId.length >= 12,
        select: (res) => res.data,
      },
    },
  );

  let content;
  if (isPending) content = <PanelState state="loading" />;
  else if (isError || !Array.isArray(data))
    content = <PanelState state="error" />;
  else if (data.length === 0)
    content = <PanelState state="empty" emptyText={t`No activity yet.`} />;
  else
    content = (
      <ul className="max-h-96 space-y-4 overflow-y-auto pr-1">
        {data.map((item) => (
          <li key={item.publicId} className="flex gap-3 text-sm">
            <Avatar
              size="sm"
              name={item.actor.name ?? ""}
              email=""
              imageUrl={
                item.actor.image ? getAvatarUrl(item.actor.image) : undefined
              }
            />
            <div className="min-w-0">
              <p className="text-neutral-900 dark:text-dark-1000">
                <span className="font-medium">
                  {item.actor.name ?? t`Someone`}
                </span>{" "}
                {describe(item)}{" "}
                <Link
                  href={`/cards/${item.card.publicId}`}
                  className="text-blue-600 hover:underline dark:text-blue-400"
                >
                  {item.card.title}
                </Link>
              </p>
              <p className="text-xs text-light-900 dark:text-dark-900">
                {item.board.name} ·{" "}
                {formatDistanceToNow(new Date(item.createdAt), {
                  addSuffix: true,
                })}
              </p>
            </div>
          </li>
        ))}
      </ul>
    );

  return (
    <Panel
      title={t`Recent activity`}
      description={t`What changed across the selected boards.`}
    >
      {content}
    </Panel>
  );
}

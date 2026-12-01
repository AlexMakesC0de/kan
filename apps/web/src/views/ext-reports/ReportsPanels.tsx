import Link from "next/link";
import { t } from "@lingui/core/macro";
import { HiOutlineInformationCircle } from "react-icons/hi2";

import { useGetReportSummary } from "@kan/api-client/ext-hooks";

import { PriorityBars } from "./components/PriorityBars";
import { RecentActivity } from "./components/RecentActivity";
import { StatusDonut } from "./components/StatusDonut";
import { SummaryTiles } from "./components/SummaryTiles";
import { TeamWorkload } from "./components/TeamWorkload";
import { PanelState } from "./shared";

export function useReportSummary(
  workspacePublicId: string,
  boardPublicId: string | undefined,
) {
  const ready = workspacePublicId.length >= 12;
  const query = useGetReportSummary(
    workspacePublicId,
    { boardPublicId },
    { query: { enabled: ready, select: (res) => res.data } },
  );
  const summary = query.data && "tiles" in query.data ? query.data : undefined;
  return {
    summary,
    failed: query.isError || (!!query.data && !summary),
    loading: query.isPending || !ready,
  };
}

export function ReportsPanels({
  workspacePublicId,
  boardPublicId,
}: {
  workspacePublicId: string;
  boardPublicId: string | undefined;
}) {
  const { summary, failed, loading } = useReportSummary(
    workspacePublicId,
    boardPublicId,
  );

  if (failed) return <PanelState state="error" />;

  return (
    <div className="space-y-6">
      {summary && summary.guessedStatusBoards.length > 0 && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
          <HiOutlineInformationCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <p>
            {t`Some lists have no status set, so their status is guessed from the list name. Set it in each board's menu under "Report statuses":`}{" "}
            {summary.guessedStatusBoards.map((board, i) => (
              <span key={board.publicId}>
                {i > 0 && ", "}
                <Link
                  href={`/boards/${board.publicId}`}
                  className="font-medium underline"
                >
                  {board.name}
                </Link>
              </span>
            ))}
          </p>
        </div>
      )}

      <SummaryTiles
        tiles={summary?.tiles}
        isLoading={loading}
        boardPublicId={boardPublicId}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <StatusDonut
          status={summary?.status}
          isLoading={loading}
          isError={failed}
          boardPublicId={boardPublicId}
        />
        <RecentActivity
          workspacePublicId={loading ? "" : workspacePublicId}
          boardPublicId={boardPublicId}
        />
        <PriorityBars
          priority={summary?.priority}
          isLoading={loading}
          isError={failed}
          boardPublicId={boardPublicId}
        />
        <TeamWorkload
          workload={summary?.workload}
          isLoading={loading}
          isError={failed}
          boardPublicId={boardPublicId}
        />
      </div>
    </div>
  );
}

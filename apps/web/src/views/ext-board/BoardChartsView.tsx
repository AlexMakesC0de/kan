import Link from "next/link";
import { t } from "@lingui/core/macro";

import { ReportsPanels } from "~/views/ext-reports/ReportsPanels";

export function BoardChartsView({
  workspacePublicId,
  boardPublicId,
}: {
  workspacePublicId: string;
  boardPublicId: string;
}) {
  return (
    <div className="relative z-10 h-full overflow-y-auto px-5 pb-10 md:px-8">
      <div className="mx-auto max-w-[1200px]">
        <div className="mb-4 flex justify-end">
          <Link
            href={`/reports?boardPublicId=${boardPublicId}`}
            className="text-xs text-light-900 underline hover:text-light-1000 dark:text-dark-900 dark:hover:text-dark-1000"
          >
            {t`Open in Reports`}
          </Link>
        </div>
        <ReportsPanels
          workspacePublicId={workspacePublicId}
          boardPublicId={boardPublicId}
        />
      </div>
    </div>
  );
}

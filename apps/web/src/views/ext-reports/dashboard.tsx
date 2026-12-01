import { useRouter } from "next/router";
import { t } from "@lingui/core/macro";

import { PageHead } from "~/components/PageHead";
import { useWorkspace } from "~/providers/workspace";
import { ReportsPanels, useReportSummary } from "./ReportsPanels";
import { queryString, ReportsHeader } from "./shared";

export default function ReportsDashboardView() {
  const router = useRouter();
  const { workspace } = useWorkspace();
  const boardPublicId = queryString(router.query.boardPublicId);
  const workspacePublicId = router.isReady ? workspace.publicId : "";
  const { summary } = useReportSummary(workspacePublicId, boardPublicId);

  return (
    <>
      <PageHead title={t`Reports | ${workspace.name}`} />
      <div className="m-auto h-full max-w-[1200px] p-6 px-5 md:px-12 md:py-10">
        <ReportsHeader boards={summary?.boards} boardPublicId={boardPublicId} />
        <ReportsPanels
          workspacePublicId={workspacePublicId}
          boardPublicId={boardPublicId}
        />
      </div>
    </>
  );
}

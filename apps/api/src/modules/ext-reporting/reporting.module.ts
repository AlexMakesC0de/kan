import { Module } from "@nestjs/common";

import {
  BoardListStatusController,
  WorkspaceReportingController,
} from "./reporting.controller.js";
import { ReportingService } from "./reporting.service.js";

@Module({
  controllers: [WorkspaceReportingController, BoardListStatusController],
  providers: [ReportingService],
})
export class ExtReportingModule {}

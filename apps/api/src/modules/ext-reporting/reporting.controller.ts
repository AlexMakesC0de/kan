import { Body, Get, Param, Put, Query } from "@nestjs/common";
import { ApiOperation, ApiParam } from "@nestjs/swagger";
import { ZodResponse } from "nestjs-zod";

import type { User } from "../../common/interfaces/user.interface.js";
import { AuthenticatedController } from "../../common/decorators/authenticated-controller.decorator.js";
import { CurrentUser } from "../../common/decorators/current-user.decorator.js";
import {
  ListStatusesDto,
  ReportActivityItemDto,
  ReportActivityQueryDto,
  ReportCardsDto,
  ReportCardsQueryDto,
  ReportScopeQueryDto,
  ReportSummaryDto,
  UpdateListStatusesDto,
} from "./dto/reporting.dto.js";
import { ReportingService } from "./reporting.service.js";

// The "Extended Reports" tag routes these endpoints to the separate extension generated client.
export const EXT_REPORTS_TAG = "Extended Reports";

@AuthenticatedController(EXT_REPORTS_TAG, "workspaces/:workspacePublicId/reports")
@ApiParam({ name: "workspacePublicId" })
export class WorkspaceReportingController {
  constructor(private readonly reportingService: ReportingService) {}

  @Get("summary")
  @ApiOperation({
    operationId: "getReportSummary",
    summary: "Dashboard totals across the boards you can access",
  })
  @ZodResponse({ status: 200, type: ReportSummaryDto })
  async summary(
    @CurrentUser() user: User,
    @Param("workspacePublicId") workspacePublicId: string,
    @Query() query: ReportScopeQueryDto,
  ): Promise<ReportSummaryDto> {
    return this.reportingService.summary({
      workspacePublicId,
      boardPublicId: query.boardPublicId,
      userId: user.id,
    });
  }

  @Get("activity")
  @ApiOperation({
    operationId: "getReportActivity",
    summary: "Recent card activity across the boards you can access",
  })
  @ZodResponse({ status: 200, type: [ReportActivityItemDto] })
  async activity(
    @CurrentUser() user: User,
    @Param("workspacePublicId") workspacePublicId: string,
    @Query() query: ReportActivityQueryDto,
  ) {
    return this.reportingService.activity({
      workspacePublicId,
      boardPublicId: query.boardPublicId,
      limit: query.limit,
      userId: user.id,
    });
  }

  @Get("cards")
  @ApiOperation({
    operationId: "getReportCards",
    summary: "Cards across the boards you can access, filtered and sorted",
  })
  @ZodResponse({ status: 200, type: ReportCardsDto })
  async cards(
    @CurrentUser() user: User,
    @Param("workspacePublicId") workspacePublicId: string,
    @Query() query: ReportCardsQueryDto,
  ): Promise<ReportCardsDto> {
    return this.reportingService.cards({
      workspacePublicId,
      ...query,
      userId: user.id,
    });
  }
}

@AuthenticatedController(EXT_REPORTS_TAG, "boards/:boardPublicId/list-statuses")
@ApiParam({ name: "boardPublicId" })
export class BoardListStatusController {
  constructor(private readonly reportingService: ReportingService) {}

  @Get()
  @ApiOperation({
    operationId: "getListStatuses",
    summary: "Report status of each list on a board",
  })
  @ZodResponse({ status: 200, type: ListStatusesDto })
  async get(
    @CurrentUser() user: User,
    @Param("boardPublicId") boardPublicId: string,
  ): Promise<ListStatusesDto> {
    return this.reportingService.getListStatuses({
      boardPublicId,
      userId: user.id,
    });
  }

  @Put()
  @ApiOperation({
    operationId: "updateListStatuses",
    summary: "Set the report status of lists on a board",
  })
  @ZodResponse({ status: 200, type: ListStatusesDto })
  async update(
    @CurrentUser() user: User,
    @Param("boardPublicId") boardPublicId: string,
    @Body() input: UpdateListStatusesDto,
  ): Promise<ListStatusesDto> {
    return this.reportingService.updateListStatuses({
      boardPublicId,
      items: input.items,
      userId: user.id,
    });
  }
}

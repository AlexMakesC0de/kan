import { Body, Get, Param, Put } from "@nestjs/common";
import { ApiOperation, ApiParam } from "@nestjs/swagger";
import { ZodResponse } from "nestjs-zod";

import type { User } from "../../common/interfaces/user.interface.js";
import { AuthenticatedController } from "../../common/decorators/authenticated-controller.decorator.js";
import { CurrentUser } from "../../common/decorators/current-user.decorator.js";
import { EXT_REPORTS_TAG } from "../ext-reporting/reporting.controller.js";
import {
  BoardScheduleDto,
  StartDateDto,
  UpdateStartDateDto,
} from "./dto/schedule.dto.js";
import { ScheduleService } from "./schedule.service.js";

@AuthenticatedController(EXT_REPORTS_TAG, "boards/:boardPublicId/schedule")
@ApiParam({ name: "boardPublicId" })
export class BoardScheduleController {
  constructor(private readonly scheduleService: ScheduleService) {}

  @Get()
  @ApiOperation({
    operationId: "getBoardSchedule",
    summary: "Start dates of the board's active cards",
  })
  @ZodResponse({ status: 200, type: BoardScheduleDto })
  async get(
    @CurrentUser() user: User,
    @Param("boardPublicId") boardPublicId: string,
  ): Promise<BoardScheduleDto> {
    return this.scheduleService.boardSchedule({
      boardPublicId,
      userId: user.id,
    });
  }
}

@AuthenticatedController(EXT_REPORTS_TAG, "cards/:cardPublicId/start-date")
@ApiParam({ name: "cardPublicId" })
export class CardStartDateController {
  constructor(private readonly scheduleService: ScheduleService) {}

  @Get()
  @ApiOperation({
    operationId: "getCardStartDate",
    summary: "A card's start date",
  })
  @ZodResponse({ status: 200, type: StartDateDto })
  async get(
    @CurrentUser() user: User,
    @Param("cardPublicId") cardPublicId: string,
  ): Promise<StartDateDto> {
    return this.scheduleService.getStartDate({ cardPublicId, userId: user.id });
  }

  @Put()
  @ApiOperation({
    operationId: "updateCardStartDate",
    summary: "Set or clear a card's start date",
  })
  @ZodResponse({ status: 200, type: StartDateDto })
  async update(
    @CurrentUser() user: User,
    @Param("cardPublicId") cardPublicId: string,
    @Body() body: UpdateStartDateDto,
  ): Promise<StartDateDto> {
    return this.scheduleService.setStartDate({
      cardPublicId,
      userId: user.id,
      startDate: body.startDate ? new Date(body.startDate) : null,
    });
  }
}

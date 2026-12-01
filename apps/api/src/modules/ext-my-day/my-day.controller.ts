import { Delete, Get, Param, Put, Query } from "@nestjs/common";
import { ApiOperation, ApiParam } from "@nestjs/swagger";
import { ZodResponse } from "nestjs-zod";

import type { User } from "../../common/interfaces/user.interface.js";
import { AuthenticatedController } from "../../common/decorators/authenticated-controller.decorator.js";
import { CurrentUser } from "../../common/decorators/current-user.decorator.js";
import { EXT_REPORTS_TAG } from "../ext-reporting/reporting.controller.js";
import {
  MyDayDto,
  MyDayQueryDto,
  MyDayUpdateDto,
} from "./dto/my-day.dto.js";
import { MyDayService } from "./my-day.service.js";

@AuthenticatedController(
  EXT_REPORTS_TAG,
  "workspaces/:workspacePublicId/my-day",
)
@ApiParam({ name: "workspacePublicId" })
export class WorkspaceMyDayController {
  constructor(private readonly myDayService: MyDayService) {}

  @Get()
  @ApiOperation({
    operationId: "getMyDay",
    summary: "Your cards pinned for the day in this workspace",
  })
  @ZodResponse({ status: 200, type: MyDayDto })
  async get(
    @CurrentUser() user: User,
    @Param("workspacePublicId") workspacePublicId: string,
    @Query() query: MyDayQueryDto,
  ): Promise<MyDayDto> {
    return this.myDayService.list({
      workspacePublicId,
      day: query.day,
      userId: user.id,
    });
  }
}

@AuthenticatedController(EXT_REPORTS_TAG, "cards/:cardPublicId/my-day")
@ApiParam({ name: "cardPublicId" })
export class CardMyDayController {
  constructor(private readonly myDayService: MyDayService) {}

  @Put()
  @ApiOperation({
    operationId: "addToMyDay",
    summary: "Pin a card for the day",
  })
  @ZodResponse({ status: 200, type: MyDayUpdateDto })
  async add(
    @CurrentUser() user: User,
    @Param("cardPublicId") cardPublicId: string,
    @Query() query: MyDayQueryDto,
  ): Promise<MyDayUpdateDto> {
    await this.myDayService.pin({
      cardPublicId,
      day: query.day,
      userId: user.id,
    });
    return { success: true };
  }

  @Delete()
  @ApiOperation({
    operationId: "removeFromMyDay",
    summary: "Unpin a card for the day",
  })
  @ZodResponse({ status: 200, type: MyDayUpdateDto })
  async remove(
    @CurrentUser() user: User,
    @Param("cardPublicId") cardPublicId: string,
    @Query() query: MyDayQueryDto,
  ): Promise<MyDayUpdateDto> {
    await this.myDayService.unpin({
      cardPublicId,
      day: query.day,
      userId: user.id,
    });
    return { success: true };
  }
}

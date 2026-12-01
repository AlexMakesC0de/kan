import { Body, Delete, Get, Param, Post, Put } from "@nestjs/common";
import { ApiOperation, ApiParam } from "@nestjs/swagger";
import { ZodResponse } from "nestjs-zod";

import type { User } from "../../common/interfaces/user.interface.js";
import { AuthenticatedController } from "../../common/decorators/authenticated-controller.decorator.js";
import { CurrentUser } from "../../common/decorators/current-user.decorator.js";
import { EXT_REPORTS_TAG } from "../ext-reporting/reporting.controller.js";
import {
  CreateGoalDto,
  GoalDto,
  GoalListDto,
  GoalSuccessDto,
  UpdateGoalDto,
} from "./dto/goals.dto.js";
import { GoalsService } from "./goals.service.js";

@AuthenticatedController(EXT_REPORTS_TAG, "boards/:boardPublicId/goals")
@ApiParam({ name: "boardPublicId" })
export class BoardGoalsController {
  constructor(private readonly goalsService: GoalsService) {}

  @Get()
  @ApiOperation({
    operationId: "getBoardGoals",
    summary: "The board's goals with their linked cards and progress",
  })
  @ZodResponse({ status: 200, type: GoalListDto })
  async list(
    @CurrentUser() user: User,
    @Param("boardPublicId") boardPublicId: string,
  ): Promise<GoalListDto> {
    return this.goalsService.list({ boardPublicId, userId: user.id });
  }

  @Post()
  @ApiOperation({ operationId: "createGoal", summary: "Add a goal" })
  @ZodResponse({ status: 201, type: GoalDto })
  async create(
    @CurrentUser() user: User,
    @Param("boardPublicId") boardPublicId: string,
    @Body() body: CreateGoalDto,
  ): Promise<GoalDto> {
    return this.goalsService.create({
      boardPublicId,
      userId: user.id,
      fields: body,
    });
  }
}

@AuthenticatedController(EXT_REPORTS_TAG, "goals/:goalPublicId")
@ApiParam({ name: "goalPublicId" })
export class GoalController {
  constructor(private readonly goalsService: GoalsService) {}

  @Put()
  @ApiOperation({ operationId: "updateGoal", summary: "Edit a goal" })
  @ZodResponse({ status: 200, type: GoalDto })
  async update(
    @CurrentUser() user: User,
    @Param("goalPublicId") goalPublicId: string,
    @Body() body: UpdateGoalDto,
  ): Promise<GoalDto> {
    return this.goalsService.update({
      goalPublicId,
      userId: user.id,
      fields: body,
    });
  }

  @Delete()
  @ApiOperation({ operationId: "deleteGoal", summary: "Delete a goal" })
  @ZodResponse({ status: 200, type: GoalSuccessDto })
  async remove(
    @CurrentUser() user: User,
    @Param("goalPublicId") goalPublicId: string,
  ): Promise<GoalSuccessDto> {
    await this.goalsService.remove({ goalPublicId, userId: user.id });
    return { success: true };
  }

  @Put("cards/:cardPublicId")
  @ApiParam({ name: "cardPublicId" })
  @ApiOperation({ operationId: "linkGoalCard", summary: "Link a card" })
  @ZodResponse({ status: 200, type: GoalSuccessDto })
  async link(
    @CurrentUser() user: User,
    @Param("goalPublicId") goalPublicId: string,
    @Param("cardPublicId") cardPublicId: string,
  ): Promise<GoalSuccessDto> {
    await this.goalsService.setLink({
      goalPublicId,
      cardPublicId,
      userId: user.id,
      linked: true,
    });
    return { success: true };
  }

  @Delete("cards/:cardPublicId")
  @ApiParam({ name: "cardPublicId" })
  @ApiOperation({ operationId: "unlinkGoalCard", summary: "Unlink a card" })
  @ZodResponse({ status: 200, type: GoalSuccessDto })
  async unlink(
    @CurrentUser() user: User,
    @Param("goalPublicId") goalPublicId: string,
    @Param("cardPublicId") cardPublicId: string,
  ): Promise<GoalSuccessDto> {
    await this.goalsService.setLink({
      goalPublicId,
      cardPublicId,
      userId: user.id,
      linked: false,
    });
    return { success: true };
  }
}

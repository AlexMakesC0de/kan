import { Module } from "@nestjs/common";

import { BoardGoalsController, GoalController } from "./goals.controller.js";
import { GoalsService } from "./goals.service.js";

@Module({
  controllers: [BoardGoalsController, GoalController],
  providers: [GoalsService],
})
export class ExtGoalsModule {}

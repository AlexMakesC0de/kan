import { Module } from "@nestjs/common";

import {
  BoardScheduleController,
  CardStartDateController,
} from "./schedule.controller.js";
import { ScheduleService } from "./schedule.service.js";

@Module({
  controllers: [BoardScheduleController, CardStartDateController],
  providers: [ScheduleService],
})
export class ExtScheduleModule {}

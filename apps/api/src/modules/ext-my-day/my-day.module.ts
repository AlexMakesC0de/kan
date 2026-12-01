import { Module } from "@nestjs/common";

import {
  CardMyDayController,
  WorkspaceMyDayController,
} from "./my-day.controller.js";
import { MyDayService } from "./my-day.service.js";

@Module({
  controllers: [WorkspaceMyDayController, CardMyDayController],
  providers: [MyDayService],
})
export class ExtMyDayModule {}

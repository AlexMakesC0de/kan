import { createZodDto } from "nestjs-zod";
import { z } from "zod";

export const BoardScheduleSchema = z.object({
  items: z.array(
    z.object({
      cardPublicId: z.string(),
      startDate: z.iso.datetime(),
    }),
  ),
});
export class BoardScheduleDto extends createZodDto(BoardScheduleSchema) {}

export const StartDateSchema = z.object({
  startDate: z.iso.datetime().nullable(),
});
export class StartDateDto extends createZodDto(StartDateSchema) {}

export const UpdateStartDateSchema = z.object({
  startDate: z.iso
    .datetime()
    .nullable()
    .describe("The local start of the chosen day, or null to clear it."),
});
export class UpdateStartDateDto extends createZodDto(UpdateStartDateSchema) {}

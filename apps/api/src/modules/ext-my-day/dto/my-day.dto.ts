import { createZodDto } from "nestjs-zod";
import { z } from "zod";

import { LIST_STATUSES, PRIORITIES } from "@kan/shared/ext";

export const MyDayQuerySchema = z.object({
  day: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .describe("The caller's local date, YYYY-MM-DD."),
});
export class MyDayQueryDto extends createZodDto(MyDayQuerySchema) {}

export const MyDaySchema = z.object({
  items: z.array(
    z.object({
      card: z.object({
        publicId: z.string(),
        title: z.string(),
        dueDate: z.iso.datetime().nullable(),
      }),
      board: z.object({
        publicId: z.string(),
        name: z.string(),
        slug: z.string(),
      }),
      list: z.object({ publicId: z.string(), name: z.string() }),
      status: z.enum(LIST_STATUSES),
      priority: z.enum(PRIORITIES),
    }),
  ),
});
export class MyDayDto extends createZodDto(MyDaySchema) {}

export const MyDayUpdateSchema = z.object({ success: z.boolean() });
export class MyDayUpdateDto extends createZodDto(MyDayUpdateSchema) {}

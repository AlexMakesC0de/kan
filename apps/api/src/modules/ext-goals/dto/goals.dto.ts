import { createZodDto } from "nestjs-zod";
import { z } from "zod";

import { GOAL_STATUSES } from "@kan/db/ext/schema";
import { LIST_STATUSES, PRIORITIES } from "@kan/shared/ext";

const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), {
    message: "Invalid date",
  });

export const GoalSchema = z.object({
  publicId: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  status: z.enum(GOAL_STATUSES),
  endDate: z.string().nullable(),
  progress: z.object({ done: z.number(), total: z.number() }),
  cards: z.array(
    z.object({
      publicId: z.string(),
      cardNumber: z.number().nullable(),
      title: z.string(),
      dueDate: z.iso.datetime().nullable(),
      list: z.object({ publicId: z.string(), name: z.string() }),
      status: z.enum(LIST_STATUSES),
      priority: z.enum(PRIORITIES),
      assignees: z.array(
        z.object({
          publicId: z.string(),
          name: z.string().nullable(),
          image: z.string().nullable(),
        }),
      ),
    }),
  ),
});
export class GoalDto extends createZodDto(GoalSchema) {}

export const GoalListSchema = z.object({ goals: z.array(GoalSchema) });
export class GoalListDto extends createZodDto(GoalListSchema) {}

const nameField = z.string().trim().min(1).max(200);
const descriptionField = z.string().trim().max(2000).nullable();

export const CreateGoalSchema = z.object({
  name: nameField,
  description: descriptionField.optional(),
  status: z.enum(GOAL_STATUSES).optional(),
  endDate: dateOnly.nullable().optional(),
});
export class CreateGoalDto extends createZodDto(CreateGoalSchema) {}

export const UpdateGoalSchema = CreateGoalSchema.partial();
export class UpdateGoalDto extends createZodDto(UpdateGoalSchema) {}

export const GoalSuccessSchema = z.object({ success: z.boolean() });
export class GoalSuccessDto extends createZodDto(GoalSuccessSchema) {}

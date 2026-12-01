import { createZodDto } from "nestjs-zod";
import { z } from "zod";

import { LIST_STATUSES, PRIORITIES } from "../reporting.rules.js";

const ListStatusEnum = z.enum(LIST_STATUSES);
const PriorityEnum = z.enum(PRIORITIES);

const PersonSchema = z.object({
  publicId: z.string(),
  name: z.string().nullable(),
  image: z.string().nullable(),
});

const BoardRefSchema = z.object({
  publicId: z.string(),
  name: z.string(),
  slug: z.string(),
});

export const ReportScopeQuerySchema = z.object({
  boardPublicId: z
    .string()
    .min(12)
    .optional()
    .describe("Limit the report to one board."),
});
export class ReportScopeQueryDto extends createZodDto(ReportScopeQuerySchema) {}

export const ReportSummarySchema = z.object({
  generatedAt: z.iso.datetime(),
  boards: z.array(BoardRefSchema),
  tiles: z.object({
    overdue: z.number(),
    dueSoon: z.number(),
    completed: z.number(),
    created: z.number(),
  }),
  status: z.object({
    todo: z.number(),
    in_progress: z.number(),
    done: z.number(),
  }),
  priority: z.object({
    highest: z.number(),
    high: z.number(),
    medium: z.number(),
    low: z.number(),
    lowest: z.number(),
    none: z.number(),
  }),
  workload: z.array(
    z.object({
      member: PersonSchema.nullable().describe("Null for the Unassigned row."),
      open: z.number(),
      overdue: z.number(),
    }),
  ),
  guessedStatusBoards: z.array(BoardRefSchema),
});
export class ReportSummaryDto extends createZodDto(ReportSummarySchema) {}

export const ReportActivityQuerySchema = ReportScopeQuerySchema.extend({
  limit: z.coerce.number().int().min(1).max(100).default(30),
});
export class ReportActivityQueryDto extends createZodDto(
  ReportActivityQuerySchema,
) {}

export const ReportActivityItemSchema = z.object({
  publicId: z.string(),
  type: z.string(),
  createdAt: z.iso.datetime(),
  actor: z.object({ name: z.string().nullable(), image: z.string().nullable() }),
  card: z.object({ publicId: z.string(), title: z.string() }),
  board: BoardRefSchema,
  fromListName: z.string().nullable(),
  toListName: z.string().nullable(),
  labelName: z.string().nullable(),
});
export class ReportActivityItemDto extends createZodDto(
  ReportActivityItemSchema,
) {}

export const ReportCardsQuerySchema = ReportScopeQuerySchema.extend({
  assignee: z
    .string()
    .optional()
    .describe("Workspace member public ID, 'me' or 'unassigned'."),
  status: ListStatusEnum.optional().describe(
    "Defaults to every status except done.",
  ),
  priority: PriorityEnum.optional(),
  due: z.enum(["overdue", "week", "none"]).optional(),
  sort: z.enum(["due", "priority"]).default("due"),
});
export class ReportCardsQueryDto extends createZodDto(ReportCardsQuerySchema) {}

export const ReportCardsSchema = z.object({
  total: z.number(),
  truncated: z.boolean(),
  items: z.array(
    z.object({
      publicId: z.string(),
      title: z.string(),
      dueDate: z.iso.datetime().nullable(),
      overdue: z.boolean(),
      status: ListStatusEnum,
      priority: PriorityEnum,
      listName: z.string(),
      board: BoardRefSchema,
      assignees: z.array(PersonSchema),
    }),
  ),
});
export class ReportCardsDto extends createZodDto(ReportCardsSchema) {}

export const ListStatusItemSchema = z.object({
  publicId: z.string(),
  name: z.string(),
  status: ListStatusEnum,
  isDefault: z.boolean(),
});
export const ListStatusesSchema = z.object({
  items: z.array(ListStatusItemSchema),
});
export class ListStatusesDto extends createZodDto(ListStatusesSchema) {}

export const UpdateListStatusesSchema = z.object({
  items: z
    .array(
      z.object({
        listPublicId: z.string().min(12),
        status: ListStatusEnum,
      }),
    )
    .min(1)
    .max(200)
    .refine(
      (items) =>
        new Set(items.map((item) => item.listPublicId)).size === items.length,
      { message: "Each list may appear only once." },
    ),
});
export class UpdateListStatusesDto extends createZodDto(
  UpdateListStatusesSchema,
) {}

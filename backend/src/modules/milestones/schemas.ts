import { z } from "zod";
import { isoDateSchema, paginationSchema, uuidSchema } from "../../lib/pagination.js";

export const milestoneStatusSchema = z.enum(["NOT_STARTED", "IN_PROGRESS", "COMPLETED"]);
export const taskStatusSchema = z.enum(["TODO", "IN_PROGRESS", "DONE", "CANCELLED"]);

export const createMilestoneSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().max(4000).optional(),
    dueAt: isoDateSchema.nullable().optional(),
  })
  .strict();

export const updateMilestoneSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(4000).nullable().optional(),
    dueAt: isoDateSchema.nullable().optional(),
    status: milestoneStatusSchema.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one updatable field is required",
  });

export const listMilestonesQuerySchema = paginationSchema.extend({
  status: milestoneStatusSchema.optional(),
});

export const createTaskSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().max(4000).optional(),
    dueAt: isoDateSchema.nullable().optional(),
    assignedToUserId: uuidSchema.nullable().optional(),
    assignedOrganisationId: uuidSchema.nullable().optional(),
  })
  .strict();

export const updateTaskSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(4000).nullable().optional(),
    dueAt: isoDateSchema.nullable().optional(),
    status: taskStatusSchema.optional(),
    assignedToUserId: uuidSchema.nullable().optional(),
    assignedOrganisationId: uuidSchema.nullable().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one updatable field is required",
  });

export type CreateMilestoneInput = z.infer<typeof createMilestoneSchema>;
export type UpdateMilestoneInput = z.infer<typeof updateMilestoneSchema>;
export type ListMilestonesQuery = z.infer<typeof listMilestonesQuerySchema>;
export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;

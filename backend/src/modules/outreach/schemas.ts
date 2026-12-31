import { z } from "zod";
import { isoDateSchema, paginationSchema, uuidSchema } from "../../lib/pagination.js";

export const outreachTypeSchema = z.enum(["CALL", "MEETING", "EMAIL", "OTHER"]);
export const followUpStatusSchema = z.enum(["PENDING", "COMPLETED", "CANCELLED"]);

export const createOutreachSchema = z
  .object({
    organisationId: uuidSchema.optional(),
    partnershipId: uuidSchema.optional(),
    type: outreachTypeSchema,
    subject: z.string().trim().min(1).max(200),
    notes: z.string().trim().max(4000).optional(),
    occurredAt: isoDateSchema,
  })
  .strict()
  .refine((data) => Boolean(data.organisationId || data.partnershipId), {
    message: "Either organisationId or partnershipId is required",
    path: ["organisationId"],
  });

export const updateOutreachSchema = z
  .object({
    type: outreachTypeSchema.optional(),
    subject: z.string().trim().min(1).max(200).optional(),
    notes: z.string().trim().max(4000).nullable().optional(),
    occurredAt: isoDateSchema.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one updatable field is required",
  });

export const listOutreachQuerySchema = paginationSchema.extend({
  organisationId: uuidSchema.optional(),
  partnershipId: uuidSchema.optional(),
  type: outreachTypeSchema.optional(),
  from: isoDateSchema.optional(),
  to: isoDateSchema.optional(),
});

export const createFollowUpSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    notes: z.string().trim().max(4000).optional(),
    dueAt: isoDateSchema.nullable().optional(),
    assignedToUserId: uuidSchema.optional(),
    outreachActivityId: uuidSchema.optional(),
    organisationId: uuidSchema.optional(),
    partnershipId: uuidSchema.optional(),
  })
  .strict()
  .refine(
    (data) => Boolean(data.outreachActivityId || data.organisationId || data.partnershipId),
    {
      message: "At least one of outreachActivityId, organisationId or partnershipId is required",
      path: ["organisationId"],
    },
  );

export const updateFollowUpSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    notes: z.string().trim().max(4000).nullable().optional(),
    dueAt: isoDateSchema.nullable().optional(),
    status: followUpStatusSchema.optional(),
    assignedToUserId: uuidSchema.nullable().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one updatable field is required",
  });

export const listFollowUpsQuerySchema = paginationSchema.extend({
  organisationId: uuidSchema.optional(),
  partnershipId: uuidSchema.optional(),
  status: followUpStatusSchema.optional(),
  mine: z
    .enum(["true", "false"])
    .optional()
    .transform((value) => value === "true"),
});

export type CreateOutreachInput = z.infer<typeof createOutreachSchema>;
export type UpdateOutreachInput = z.infer<typeof updateOutreachSchema>;
export type ListOutreachQuery = z.infer<typeof listOutreachQuerySchema>;
export type CreateFollowUpInput = z.infer<typeof createFollowUpSchema>;
export type UpdateFollowUpInput = z.infer<typeof updateFollowUpSchema>;
export type ListFollowUpsQuery = z.infer<typeof listFollowUpsQuerySchema>;

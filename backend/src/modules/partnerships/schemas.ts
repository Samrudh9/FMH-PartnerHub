import { z } from "zod";
import { paginationSchema, uuidSchema } from "../../lib/pagination.js";

export const partnershipStageSchema = z.enum([
  "IDENTIFIED",
  "QUALIFYING",
  "PROPOSAL",
  "NEGOTIATION",
  "AGREED",
  "CLOSED_LOST",
  "ARCHIVED",
]);

export const createPartnershipSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().max(4000).optional(),
    ownerOrganisationId: uuidSchema,
    partnerOrganisationId: uuidSchema.nullable().optional(),
    ownerUserId: uuidSchema.optional(),
  })
  .strict();

export const updatePartnershipSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(4000).nullable().optional(),
    ownerUserId: uuidSchema.optional(),
    partnerOrganisationId: uuidSchema.nullable().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one updatable field is required",
  });

export const listPartnershipsQuerySchema = paginationSchema.extend({
  stage: partnershipStageSchema.optional(),
  organisationId: uuidSchema.optional(),
  q: z.string().trim().max(100).optional(),
});

export const createStageTransitionSchema = z
  .object({
    stage: partnershipStageSchema,
    note: z.string().trim().max(1000).optional(),
  })
  .strict();

export type CreatePartnershipInput = z.infer<typeof createPartnershipSchema>;
export type UpdatePartnershipInput = z.infer<typeof updatePartnershipSchema>;
export type ListPartnershipsQuery = z.infer<typeof listPartnershipsQuerySchema>;
export type CreateStageTransitionInput = z.infer<typeof createStageTransitionSchema>;

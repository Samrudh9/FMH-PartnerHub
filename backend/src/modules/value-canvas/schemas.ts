import { z } from "zod";
import { uuidSchema } from "../../lib/pagination.js";

const contributionSchema = z.object({
  organisationId: uuidSchema.optional(),
  description: z.string().trim().min(1).max(1000),
  expectedBenefit: z.string().trim().max(1000).optional(),
});

const objectiveSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(1000).optional(),
  successCriteria: z.string().trim().max(1000).optional(),
});

const riskSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(1000).optional(),
  severity: z.enum(["LOW", "MEDIUM", "HIGH"]).default("MEDIUM"),
});

const shortTextList = z.array(z.string().trim().min(1).max(500)).max(100);

export const canvasStatusSchema = z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]);

export const createCanvasSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    summary: z.string().trim().max(4000).optional(),
    status: canvasStatusSchema.optional(),
    contributions: z.array(contributionSchema).max(100).optional(),
    objectives: z.array(objectiveSchema).max(100).optional(),
    resources: shortTextList.optional(),
    risks: z.array(riskSchema).max(100).optional(),
    dependencies: shortTextList.optional(),
    successCriteria: shortTextList.optional(),
  })
  .strict();

export const updateCanvasSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    summary: z.string().trim().max(4000).nullable().optional(),
    status: canvasStatusSchema.optional(),
    contributions: z.array(contributionSchema).max(100).optional(),
    objectives: z.array(objectiveSchema).max(100).optional(),
    resources: shortTextList.optional(),
    risks: z.array(riskSchema).max(100).optional(),
    dependencies: shortTextList.optional(),
    successCriteria: shortTextList.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one updatable field is required",
  });

export type CreateCanvasInput = z.infer<typeof createCanvasSchema>;
export type UpdateCanvasInput = z.infer<typeof updateCanvasSchema>;

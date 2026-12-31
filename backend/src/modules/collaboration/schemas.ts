import { z } from "zod";

const documentUrlSchema = z
  .string()
  .trim()
  .max(1000)
  .url()
  .refine((value) => {
    try {
      const parsed = new URL(value);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  }, "Document URL must be an http or https URL");

export const createDocumentSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    url: documentUrlSchema,
    description: z.string().trim().max(2000).optional(),
  })
  .strict();

export const updateDocumentSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    url: documentUrlSchema.optional(),
    description: z.string().trim().max(2000).nullable().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one updatable field is required",
  });

export const decisionStatusSchema = z.enum(["PROPOSED", "APPROVED", "REJECTED"]);

export const createDecisionSchema = z
  .object({
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().max(4000).optional(),
  })
  .strict();

export const updateDecisionSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(4000).nullable().optional(),
    status: decisionStatusSchema.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one updatable field is required",
  });

export type CreateDocumentInput = z.infer<typeof createDocumentSchema>;
export type UpdateDocumentInput = z.infer<typeof updateDocumentSchema>;
export type CreateDecisionInput = z.infer<typeof createDecisionSchema>;
export type UpdateDecisionInput = z.infer<typeof updateDecisionSchema>;

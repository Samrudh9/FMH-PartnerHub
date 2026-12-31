import { z } from "zod";

export const updateMeSchema = z
  .object({
    name: z.string().trim().min(1).max(100).optional(),
  })
  .strict()
  .refine((data) => data.name !== undefined, {
    message: "At least one updatable field is required",
  });

export type UpdateMeInput = z.infer<typeof updateMeSchema>;

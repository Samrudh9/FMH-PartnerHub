import { z } from "zod";

const websiteSchema = z
  .string()
  .trim()
  .max(500)
  .url()
  .refine((value) => {
    try {
      const parsed = new URL(value);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  }, "Website must be an http or https URL");

export const createOrganisationSchema = z
  .object({
    name: z.string().trim().min(1).max(150),
    description: z.string().trim().max(2000).optional(),
    website: websiteSchema.optional(),
    industry: z.string().trim().max(100).optional(),
  })
  .strict();

export const updateOrganisationSchema = z
  .object({
    name: z.string().trim().min(1).max(150).optional(),
    description: z.string().trim().max(2000).nullable().optional(),
    website: websiteSchema.nullable().optional(),
    industry: z.string().trim().max(100).nullable().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one updatable field is required",
  });

export const organisationIdSchema = z.string().uuid();

const memberRoleSchema = z.enum(["ADMIN", "MEMBER"]);

export const addOrganisationMemberSchema = z
  .object({
    email: z.string().trim().max(254).email().transform((value) => value.toLowerCase()),
    role: memberRoleSchema.default("MEMBER"),
  })
  .strict();

export const updateOrganisationMemberSchema = z
  .object({ role: memberRoleSchema })
  .strict();

export type AddOrganisationMemberInput = z.infer<typeof addOrganisationMemberSchema>;
export type UpdateOrganisationMemberInput = z.infer<typeof updateOrganisationMemberSchema>;

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const organisationDirectoryQuerySchema = paginationSchema.extend({
  q: z.string().trim().max(100).optional(),
  industry: z.string().trim().max(100).optional(),
});

export type OrganisationDirectoryQuery = z.infer<typeof organisationDirectoryQuerySchema>;
export type CreateOrganisationInput = z.infer<typeof createOrganisationSchema>;
export type UpdateOrganisationInput = z.infer<typeof updateOrganisationSchema>;
export type PaginationInput = z.infer<typeof paginationSchema>;

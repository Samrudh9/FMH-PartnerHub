import { z } from "zod";
import { uuidSchema } from "../../lib/pagination.js";

export const workspaceStatusSchema = z.enum(["ACTIVE", "ARCHIVED"]);
export const workspaceRoleSchema = z.enum(["OWNER", "ADMIN", "MEMBER", "VIEWER"]);

export const createWorkspaceSchema = z
  .object({
    name: z.string().trim().min(1).max(150),
    description: z.string().trim().max(4000).optional(),
  })
  .strict();

export const updateWorkspaceSchema = z
  .object({
    name: z.string().trim().min(1).max(150).optional(),
    description: z.string().trim().max(4000).nullable().optional(),
    status: workspaceStatusSchema.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one updatable field is required",
  });

export const updateWorkspaceMemberSchema = z
  .object({ role: workspaceRoleSchema })
  .strict();

export const createInvitationSchema = z
  .object({
    email: z.string().trim().max(254).email().transform((value) => value.toLowerCase()),
    role: z.enum(["ADMIN", "MEMBER", "VIEWER"]).default("MEMBER"),
    expiresInDays: z.coerce.number().int().min(1).max(30).default(7),
  })
  .strict();

export const acceptInvitationSchema = z.object({ token: z.string().min(20).max(200) }).strict();

export const listInvitationsQuerySchema = z.object({
  workspaceId: uuidSchema.optional(),
  status: z.enum(["PENDING", "ACCEPTED", "REJECTED", "REVOKED", "EXPIRED"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;
export type UpdateWorkspaceInput = z.infer<typeof updateWorkspaceSchema>;
export type UpdateWorkspaceMemberInput = z.infer<typeof updateWorkspaceMemberSchema>;
export type CreateInvitationInput = z.infer<typeof createInvitationSchema>;
export type ListInvitationsQuery = z.infer<typeof listInvitationsQuerySchema>;

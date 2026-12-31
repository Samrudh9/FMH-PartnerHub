import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { parseInput } from "../../lib/validate.js";
import { uuidSchema } from "../../lib/pagination.js";
import { sendSuccess } from "../../lib/response.js";
import {
  acceptInvitationSchema,
  createInvitationSchema,
  listInvitationsQuerySchema,
} from "../workspaces/schemas.js";
import {
  acceptInvitation,
  createInvitation,
  listInvitations,
  rejectInvitation,
  revokeInvitation,
} from "./service.js";

export const invitationsRouter = Router();

invitationsRouter.post("/workspaces/:workspaceId/invitations", requireAuth, async (req, res) => {
  const workspaceId = parseInput(uuidSchema, req.params.workspaceId);
  const input = parseInput(createInvitationSchema, req.body);
  const result = await createInvitation(req.auth!.userId, workspaceId, input);
  sendSuccess(res, 201, "Workspace invitation created", result);
});

invitationsRouter.get("/invitations", requireAuth, async (req, res) => {
  const query = parseInput(listInvitationsQuerySchema, req.query);
  const result = await listInvitations(req.auth!.userId, query);
  sendSuccess(res, 200, "Invitations retrieved", result);
});

invitationsRouter.post("/invitations/:invitationId/accept", requireAuth, async (req, res) => {
  const invitationId = parseInput(uuidSchema, req.params.invitationId);
  const input = parseInput(acceptInvitationSchema, req.body);
  const result = await acceptInvitation(req.auth!.userId, invitationId, input.token);
  sendSuccess(res, 200, "Invitation accepted", result);
});

invitationsRouter.post("/invitations/:invitationId/reject", requireAuth, async (req, res) => {
  const invitationId = parseInput(uuidSchema, req.params.invitationId);
  const invitation = await rejectInvitation(req.auth!.userId, invitationId);
  sendSuccess(res, 200, "Invitation rejected", invitation);
});

invitationsRouter.post("/invitations/:invitationId/revoke", requireAuth, async (req, res) => {
  const invitationId = parseInput(uuidSchema, req.params.invitationId);
  const invitation = await revokeInvitation(req.auth!.userId, invitationId);
  sendSuccess(res, 200, "Invitation revoked", invitation);
});

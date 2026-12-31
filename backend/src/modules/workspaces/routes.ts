import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { parseInput } from "../../lib/validate.js";
import { paginationSchema, uuidSchema } from "../../lib/pagination.js";
import { sendSuccess } from "../../lib/response.js";
import {
  createWorkspaceSchema,
  updateWorkspaceMemberSchema,
  updateWorkspaceSchema,
} from "./schemas.js";
import {
  createWorkspace,
  getWorkspace,
  listWorkspaceActivity,
  listWorkspaceMembers,
  listWorkspaces,
  removeWorkspaceMember,
  updateWorkspace,
  updateWorkspaceMemberRole,
} from "./service.js";

export const workspacesRouter = Router();

workspacesRouter.post("/partnerships/:partnershipId/workspace", requireAuth, async (req, res) => {
  const partnershipId = parseInput(uuidSchema, req.params.partnershipId);
  const input = parseInput(createWorkspaceSchema, req.body);
  const workspace = await createWorkspace(req.auth!.userId, partnershipId, input);
  sendSuccess(res, 201, "Workspace created", workspace);
});

workspacesRouter.get("/workspaces", requireAuth, async (req, res) => {
  const pagination = parseInput(paginationSchema, req.query);
  const result = await listWorkspaces(req.auth!.userId, pagination);
  sendSuccess(res, 200, "Workspaces retrieved", result);
});

workspacesRouter.get("/workspaces/:workspaceId", requireAuth, async (req, res) => {
  const workspaceId = parseInput(uuidSchema, req.params.workspaceId);
  const workspace = await getWorkspace(req.auth!.userId, workspaceId);
  sendSuccess(res, 200, "Workspace retrieved", workspace);
});

workspacesRouter.patch("/workspaces/:workspaceId", requireAuth, async (req, res) => {
  const workspaceId = parseInput(uuidSchema, req.params.workspaceId);
  const input = parseInput(updateWorkspaceSchema, req.body);
  const workspace = await updateWorkspace(req.auth!.userId, workspaceId, input);
  sendSuccess(res, 200, "Workspace updated", workspace);
});

workspacesRouter.get("/workspaces/:workspaceId/activity", requireAuth, async (req, res) => {
  const workspaceId = parseInput(uuidSchema, req.params.workspaceId);
  const pagination = parseInput(paginationSchema, req.query);
  const result = await listWorkspaceActivity(req.auth!.userId, workspaceId, pagination);
  sendSuccess(res, 200, "Workspace activity retrieved", result);
});

workspacesRouter.get("/workspaces/:workspaceId/members", requireAuth, async (req, res) => {
  const workspaceId = parseInput(uuidSchema, req.params.workspaceId);
  const pagination = parseInput(paginationSchema, req.query);
  const result = await listWorkspaceMembers(req.auth!.userId, workspaceId, pagination);
  sendSuccess(res, 200, "Workspace members retrieved", result);
});

workspacesRouter.patch("/workspaces/:workspaceId/members/:userId", requireAuth, async (req, res) => {
  const workspaceId = parseInput(uuidSchema, req.params.workspaceId);
  const userId = parseInput(uuidSchema, req.params.userId);
  const input = parseInput(updateWorkspaceMemberSchema, req.body);
  const member = await updateWorkspaceMemberRole(req.auth!.userId, workspaceId, userId, input);
  sendSuccess(res, 200, "Workspace member updated", member);
});

workspacesRouter.delete("/workspaces/:workspaceId/members/:userId", requireAuth, async (req, res) => {
  const workspaceId = parseInput(uuidSchema, req.params.workspaceId);
  const userId = parseInput(uuidSchema, req.params.userId);
  await removeWorkspaceMember(req.auth!.userId, workspaceId, userId);
  res.status(204).send();
});

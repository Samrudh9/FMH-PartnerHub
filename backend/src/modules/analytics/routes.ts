import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { parseInput } from "../../lib/validate.js";
import { uuidSchema } from "../../lib/pagination.js";
import { sendSuccess } from "../../lib/response.js";
import {
  getOrganisationOverview,
  getPartnershipAnalytics,
  getWorkspaceAnalytics,
} from "./service.js";

export const analyticsRouter = Router();

const organisationQuerySchema = z.object({ organisationId: uuidSchema });

analyticsRouter.get("/analytics/overview", requireAuth, async (req, res) => {
  const query = parseInput(organisationQuerySchema, req.query);
  const result = await getOrganisationOverview(req.auth!.userId, query.organisationId);
  sendSuccess(res, 200, "Organisation analytics overview retrieved", result);
});

analyticsRouter.get("/analytics/partnerships", requireAuth, async (req, res) => {
  const query = parseInput(organisationQuerySchema, req.query);
  const result = await getPartnershipAnalytics(req.auth!.userId, query.organisationId);
  sendSuccess(res, 200, "Partnership analytics retrieved", result);
});

analyticsRouter.get("/workspaces/:workspaceId/analytics", requireAuth, async (req, res) => {
  const workspaceId = parseInput(uuidSchema, req.params.workspaceId);
  const result = await getWorkspaceAnalytics(req.auth!.userId, workspaceId);
  sendSuccess(res, 200, "Workspace analytics retrieved", result);
});

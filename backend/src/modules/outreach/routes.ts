import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { parseInput } from "../../lib/validate.js";
import { uuidSchema } from "../../lib/pagination.js";
import { sendSuccess } from "../../lib/response.js";
import {
  createFollowUpSchema,
  createOutreachSchema,
  listFollowUpsQuerySchema,
  listOutreachQuerySchema,
  updateFollowUpSchema,
  updateOutreachSchema,
} from "./schemas.js";
import {
  createFollowUp,
  createOutreach,
  listFollowUps,
  listOutreach,
  updateFollowUp,
  updateOutreach,
} from "./service.js";

export const outreachRouter = Router();
outreachRouter.use(requireAuth);

outreachRouter.post("/", async (req, res) => {
  const input = parseInput(createOutreachSchema, req.body);
  const activity = await createOutreach(req.auth!.userId, input);
  sendSuccess(res, 201, "Outreach activity recorded", activity);
});

outreachRouter.get("/", async (req, res) => {
  const query = parseInput(listOutreachQuerySchema, req.query);
  const result = await listOutreach(req.auth!.userId, query);
  sendSuccess(res, 200, "Outreach activities retrieved", result);
});

outreachRouter.patch("/:activityId", async (req, res) => {
  const activityId = parseInput(uuidSchema, req.params.activityId);
  const input = parseInput(updateOutreachSchema, req.body);
  const activity = await updateOutreach(req.auth!.userId, activityId, input);
  sendSuccess(res, 200, "Outreach activity updated", activity);
});

export const followUpsRouter = Router();
followUpsRouter.use(requireAuth);

followUpsRouter.post("/", async (req, res) => {
  const input = parseInput(createFollowUpSchema, req.body);
  const followUp = await createFollowUp(req.auth!.userId, input);
  sendSuccess(res, 201, "Follow-up created", followUp);
});

followUpsRouter.get("/", async (req, res) => {
  const query = parseInput(listFollowUpsQuerySchema, req.query);
  const result = await listFollowUps(req.auth!.userId, query);
  sendSuccess(res, 200, "Follow-ups retrieved", result);
});

followUpsRouter.patch("/:followUpId", async (req, res) => {
  const followUpId = parseInput(uuidSchema, req.params.followUpId);
  const input = parseInput(updateFollowUpSchema, req.body);
  const followUp = await updateFollowUp(req.auth!.userId, followUpId, input);
  sendSuccess(res, 200, "Follow-up updated", followUp);
});

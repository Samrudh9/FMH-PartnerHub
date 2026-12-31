import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { parseInput } from "../../lib/validate.js";
import { uuidSchema } from "../../lib/pagination.js";
import { sendSuccess } from "../../lib/response.js";
import {
  createPartnershipSchema,
  createStageTransitionSchema,
  listPartnershipsQuerySchema,
  updatePartnershipSchema,
} from "./schemas.js";
import {
  createPartnership,
  getPartnership,
  listPartnerships,
  transitionPartnershipStage,
  updatePartnership,
} from "./service.js";

export const partnershipsRouter = Router();
partnershipsRouter.use(requireAuth);

partnershipsRouter.post("/", async (req, res) => {
  const input = parseInput(createPartnershipSchema, req.body);
  const partnership = await createPartnership(req.auth!.userId, input);
  sendSuccess(res, 201, "Partnership created", partnership);
});

partnershipsRouter.get("/", async (req, res) => {
  const query = parseInput(listPartnershipsQuerySchema, req.query);
  const result = await listPartnerships(req.auth!.userId, query);
  sendSuccess(res, 200, "Partnerships retrieved", result);
});

partnershipsRouter.get("/:partnershipId", async (req, res) => {
  const partnershipId = parseInput(uuidSchema, req.params.partnershipId);
  const partnership = await getPartnership(req.auth!.userId, partnershipId);
  sendSuccess(res, 200, "Partnership retrieved", partnership);
});

partnershipsRouter.patch("/:partnershipId", async (req, res) => {
  const partnershipId = parseInput(uuidSchema, req.params.partnershipId);
  const input = parseInput(updatePartnershipSchema, req.body);
  const partnership = await updatePartnership(req.auth!.userId, partnershipId, input);
  sendSuccess(res, 200, "Partnership updated", partnership);
});

partnershipsRouter.post("/:partnershipId/stage-transitions", async (req, res) => {
  const partnershipId = parseInput(uuidSchema, req.params.partnershipId);
  const input = parseInput(createStageTransitionSchema, req.body);
  const result = await transitionPartnershipStage(req.auth!.userId, partnershipId, input);
  sendSuccess(res, 201, "Partnership stage transitioned", result);
});

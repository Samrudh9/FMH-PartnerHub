import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { parseInput } from "../../lib/validate.js";
import { uuidSchema } from "../../lib/pagination.js";
import { sendSuccess } from "../../lib/response.js";
import { createCanvasSchema, updateCanvasSchema } from "./schemas.js";
import { createCanvas, getCanvasByPartnership, updateCanvas } from "./service.js";

export const valueCanvasRouter = Router();

valueCanvasRouter.post("/partnerships/:partnershipId/value-canvas", requireAuth, async (req, res) => {
  const partnershipId = parseInput(uuidSchema, req.params.partnershipId);
  const input = parseInput(createCanvasSchema, req.body);
  const canvas = await createCanvas(req.auth!.userId, partnershipId, input);
  sendSuccess(res, 201, "Value canvas created", canvas);
});

valueCanvasRouter.get("/partnerships/:partnershipId/value-canvas", requireAuth, async (req, res) => {
  const partnershipId = parseInput(uuidSchema, req.params.partnershipId);
  const canvas = await getCanvasByPartnership(req.auth!.userId, partnershipId);
  sendSuccess(res, 200, "Value canvas retrieved", canvas);
});

valueCanvasRouter.patch("/value-canvases/:canvasId", requireAuth, async (req, res) => {
  const canvasId = parseInput(uuidSchema, req.params.canvasId);
  const input = parseInput(updateCanvasSchema, req.body);
  const canvas = await updateCanvas(req.auth!.userId, canvasId, input);
  sendSuccess(res, 200, "Value canvas updated", canvas);
});

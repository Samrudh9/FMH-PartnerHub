import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { parseInput } from "../../lib/validate.js";
import { sendSuccess } from "../../lib/response.js";
import { updateMeSchema } from "./schemas.js";
import { getCurrentUser, updateCurrentUser } from "./service.js";

export const usersRouter = Router();

usersRouter.use(requireAuth);

usersRouter.get("/me", async (req, res) => {
  const user = await getCurrentUser(req.auth!.userId);
  sendSuccess(res, 200, "User profile retrieved", user);
});

usersRouter.patch("/me", async (req, res) => {
  const input = parseInput(updateMeSchema, req.body);
  const user = await updateCurrentUser(req.auth!.userId, input);
  sendSuccess(res, 200, "User profile updated", user);
});

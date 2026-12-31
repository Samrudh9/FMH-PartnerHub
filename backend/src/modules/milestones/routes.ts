import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { parseInput } from "../../lib/validate.js";
import { uuidSchema } from "../../lib/pagination.js";
import { sendSuccess } from "../../lib/response.js";
import {
  createMilestoneSchema,
  createTaskSchema,
  listMilestonesQuerySchema,
  updateMilestoneSchema,
  updateTaskSchema,
} from "./schemas.js";
import {
  createMilestone,
  createTask,
  listMilestones,
  updateMilestone,
  updateTask,
} from "./service.js";

export const milestonesRouter = Router();

milestonesRouter.post("/workspaces/:workspaceId/milestones", requireAuth, async (req, res) => {
  const workspaceId = parseInput(uuidSchema, req.params.workspaceId);
  const input = parseInput(createMilestoneSchema, req.body);
  const milestone = await createMilestone(req.auth!.userId, workspaceId, input);
  sendSuccess(res, 201, "Milestone created", milestone);
});

milestonesRouter.get("/workspaces/:workspaceId/milestones", requireAuth, async (req, res) => {
  const workspaceId = parseInput(uuidSchema, req.params.workspaceId);
  const query = parseInput(listMilestonesQuerySchema, req.query);
  const result = await listMilestones(req.auth!.userId, workspaceId, query);
  sendSuccess(res, 200, "Milestones retrieved", result);
});

milestonesRouter.patch("/milestones/:milestoneId", requireAuth, async (req, res) => {
  const milestoneId = parseInput(uuidSchema, req.params.milestoneId);
  const input = parseInput(updateMilestoneSchema, req.body);
  const milestone = await updateMilestone(req.auth!.userId, milestoneId, input);
  sendSuccess(res, 200, "Milestone updated", milestone);
});

milestonesRouter.post("/milestones/:milestoneId/tasks", requireAuth, async (req, res) => {
  const milestoneId = parseInput(uuidSchema, req.params.milestoneId);
  const input = parseInput(createTaskSchema, req.body);
  const task = await createTask(req.auth!.userId, milestoneId, input);
  sendSuccess(res, 201, "Task created", task);
});

milestonesRouter.patch("/tasks/:taskId", requireAuth, async (req, res) => {
  const taskId = parseInput(uuidSchema, req.params.taskId);
  const input = parseInput(updateTaskSchema, req.body);
  const task = await updateTask(req.auth!.userId, taskId, input);
  sendSuccess(res, 200, "Task updated", task);
});

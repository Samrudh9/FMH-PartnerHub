import { Router } from "express";
import { z } from "zod";
import { requireAuth } from "../../middleware/auth.js";
import { parseInput } from "../../lib/validate.js";
import { paginationSchema, uuidSchema } from "../../lib/pagination.js";
import { sendSuccess } from "../../lib/response.js";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "./service.js";

export const notificationsRouter = Router();
notificationsRouter.use(requireAuth);

const listQuerySchema = paginationSchema.extend({
  unreadOnly: z
    .enum(["true", "false"])
    .optional()
    .transform((value) => value === "true"),
});

notificationsRouter.get("/", async (req, res) => {
  const query = parseInput(listQuerySchema, req.query);
  const result = await listNotifications(
    req.auth!.userId,
    { unreadOnly: query.unreadOnly },
    { page: query.page, limit: query.limit },
  );
  sendSuccess(res, 200, "Notifications retrieved", result);
});

notificationsRouter.post("/read-all", async (req, res) => {
  const result = await markAllNotificationsRead(req.auth!.userId);
  sendSuccess(res, 200, "Notifications marked as read", result);
});

notificationsRouter.patch("/:notificationId/read", async (req, res) => {
  const notificationId = parseInput(uuidSchema, req.params.notificationId);
  const notification = await markNotificationRead(req.auth!.userId, notificationId);
  sendSuccess(res, 200, "Notification marked as read", notification);
});

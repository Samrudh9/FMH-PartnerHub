import { Router } from "express";
import { prisma } from "../../lib/prisma.js";
import { sendError, sendSuccess } from "../../lib/response.js";

export const healthRouter = Router();

healthRouter.get("/live", (_req, res) => {
  sendSuccess(res, 200, "Service is alive", { status: "ok" });
});

healthRouter.get("/ready", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    sendSuccess(res, 200, "Service is ready", { status: "ok" });
  } catch {
    sendError(res, 503, "NOT_READY", "Service is not ready");
  }
});

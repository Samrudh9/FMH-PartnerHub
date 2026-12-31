import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import pinoHttp from "pino-http";
import crypto from "node:crypto";
import { env } from "./config/env.js";
import { logger } from "./lib/logger.js";
import { errorHandler, notFoundHandler } from "./middleware/error-handler.js";
import { authRouter } from "./modules/auth/routes.js";
import { usersRouter } from "./modules/users/routes.js";
import { organisationsRouter } from "./modules/organisations/routes.js";
import { healthRouter } from "./modules/health/routes.js";
import { notificationsRouter } from "./modules/notifications/routes.js";
import { partnershipsRouter } from "./modules/partnerships/routes.js";
import { followUpsRouter, outreachRouter } from "./modules/outreach/routes.js";
import { valueCanvasRouter } from "./modules/value-canvas/routes.js";
import { workspacesRouter } from "./modules/workspaces/routes.js";
import { invitationsRouter } from "./modules/invitations/routes.js";
import { milestonesRouter } from "./modules/milestones/routes.js";
import { collaborationRouter } from "./modules/collaboration/routes.js";
import { analyticsRouter } from "./modules/analytics/routes.js";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  app.use(helmet());
  const allowedOrigins = env.CORS_ORIGIN.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  app.use(
    cors({
      origin: allowedOrigins,
      credentials: true,
    }),
  );
  app.use(
    pinoHttp({
      logger,
      genReqId: (req, res) => {
        const existing = req.headers["x-request-id"];
        const id = typeof existing === "string" && existing.length <= 100 ? existing : crypto.randomUUID();
        res.setHeader("x-request-id", id);
        return id;
      },
    }),
  );
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());

  app.use("/health", healthRouter);
  app.use("/api/v1/auth", authRouter);
  app.use("/api/v1/users", usersRouter);
  app.use("/api/v1/organisations", organisationsRouter);
  app.use("/api/v1/notifications", notificationsRouter);
  app.use("/api/v1/partnerships", partnershipsRouter);
  app.use("/api/v1/outreach", outreachRouter);
  app.use("/api/v1/follow-ups", followUpsRouter);
  app.use("/api/v1", valueCanvasRouter);
  app.use("/api/v1", workspacesRouter);
  app.use("/api/v1", invitationsRouter);
  app.use("/api/v1", milestonesRouter);
  app.use("/api/v1", collaborationRouter);
  app.use("/api/v1", analyticsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

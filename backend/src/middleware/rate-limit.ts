import { rateLimit } from "express-rate-limit";
import { isTest } from "../config/env.js";
import { sendError } from "../lib/response.js";

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: isTest ? 1000 : 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  handler: (_req, res) => {
    sendError(res, 429, "RATE_LIMITED", "Too many requests. Please try again later.");
  },
});

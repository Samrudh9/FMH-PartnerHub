import pino from "pino";
import { env, isTest } from "../config/env.js";

export const logger = pino({
  level: isTest ? "silent" : env.NODE_ENV === "production" ? "info" : "debug",
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "res.headers['set-cookie']",
      "password",
      "passwordHash",
      "token",
      "refreshToken",
    ],
    censor: "[REDACTED]",
  },
});

import type { NextFunction, Request, Response } from "express";
import { Prisma } from "../generated/prisma/client.js";
import { AppError, ValidationError } from "../lib/errors.js";
import { logger } from "../lib/logger.js";
import { sendError } from "../lib/response.js";

export function notFoundHandler(req: Request, res: Response): void {
  sendError(res, 404, "NOT_FOUND", "Resource not found");
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof AppError) {
    sendError(res, err.status, err.code, err.message, err.details);
    return;
  }

  if (err instanceof SyntaxError && "status" in err && (err as { status?: number }).status === 400) {
    sendError(res, 400, "BAD_REQUEST", "Malformed JSON body");
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P2002") {
      sendError(res, 409, "CONFLICT", "A record with these details already exists");
      return;
    }
    if (err.code === "P2025") {
      sendError(res, 404, "NOT_FOUND", "Resource not found");
      return;
    }
    if (err.code === "P2003") {
      sendError(res, 409, "CONFLICT", "Related record constraint failed");
      return;
    }
  }

  if (err instanceof ValidationError) {
    sendError(res, err.status, err.code, err.message, err.details);
    return;
  }

  logger.error({ err, method: req.method, path: req.path }, "Unhandled request error");
  sendError(res, 500, "INTERNAL_ERROR", "An unexpected error occurred");
}

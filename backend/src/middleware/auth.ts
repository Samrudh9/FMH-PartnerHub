import type { NextFunction, Request, Response } from "express";
import { prisma } from "../lib/prisma.js";
import { UnauthorizedError } from "../lib/errors.js";
import { verifyAccessToken } from "../lib/tokens.js";

export async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    throw new UnauthorizedError();
  }

  const token = header.slice("Bearer ".length).trim();
  if (!token) throw new UnauthorizedError();

  const payload = verifyAccessToken(token);
  const session = await prisma.refreshSession.findUnique({
    where: { id: payload.sid },
    select: { id: true, userId: true, revokedAt: true, expiresAt: true },
  });

  if (
    !session ||
    session.userId !== payload.sub ||
    session.revokedAt !== null ||
    session.expiresAt <= new Date()
  ) {
    throw new UnauthorizedError("Session is no longer valid", "INVALID_TOKEN");
  }

  req.auth = { userId: payload.sub, sessionId: payload.sid };
  next();
}

import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { UnauthorizedError } from "./errors.js";

const ISSUER = "fmh-partnerhub";

export type AccessTokenPayload = {
  sub: string;
  sid: string;
};

export function signAccessToken(userId: string, sessionId: string): string {
  return jwt.sign({ sid: sessionId }, env.JWT_SECRET, {
    subject: userId,
    issuer: ISSUER,
    expiresIn: env.JWT_ACCESS_TTL_SECONDS,
    algorithm: "HS256",
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET, {
      issuer: ISSUER,
      algorithms: ["HS256"],
    });
    if (typeof decoded !== "object" || decoded === null) {
      throw new UnauthorizedError("Invalid access token", "INVALID_TOKEN");
    }
    if (typeof decoded.sub !== "string" || typeof decoded.sid !== "string") {
      throw new UnauthorizedError("Invalid access token", "INVALID_TOKEN");
    }
    return { sub: decoded.sub, sid: decoded.sid };
  } catch (error) {
    if (error instanceof UnauthorizedError) throw error;
    throw new UnauthorizedError("Invalid or expired access token", "INVALID_TOKEN");
  }
}

export function generateRefreshToken(): string {
  return crypto.randomBytes(48).toString("base64url");
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function refreshExpiryDate(): Date {
  return new Date(Date.now() + env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000);
}

export const REFRESH_COOKIE_NAME = "fmh_refresh";

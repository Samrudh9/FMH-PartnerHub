import type { CookieOptions, Request, Response } from "express";
import { env, isProduction } from "../../config/env.js";
import { UnauthorizedError } from "../../lib/errors.js";
import { parseInput } from "../../lib/validate.js";
import { sendSuccess } from "../../lib/response.js";
import { REFRESH_COOKIE_NAME, verifyAccessToken } from "../../lib/tokens.js";
import { loginSchema, registerSchema } from "./schemas.js";
import {
  loginUser,
  refreshSession,
  registerUser,
  revokeRefreshToken,
  revokeSessionForUser,
  type AuthResult,
} from "./service.js";

function refreshCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    secure: isProduction,
    sameSite: "lax",
    path: "/api/v1/auth",
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
  };
}

function sendAuthResult(res: Response, status: number, message: string, result: AuthResult): void {
  const { refreshToken, ...payload } = result;
  res.setHeader("Cache-Control", "no-store");
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, refreshCookieOptions());
  sendSuccess(res, status, message, payload);
}

export async function register(req: Request, res: Response): Promise<void> {
  const input = parseInput(registerSchema, req.body);
  const user = await registerUser(input);
  sendSuccess(res, 201, "User registered", user);
}

export async function login(req: Request, res: Response): Promise<void> {
  const input = parseInput(loginSchema, req.body);
  const result = await loginUser(input);
  sendAuthResult(res, 200, "Login successful", result);
}

export async function refresh(req: Request, res: Response): Promise<void> {
  const token = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
  const result = await refreshSession(token);
  sendAuthResult(res, 200, "Session refreshed", result);
}

export async function logout(req: Request, res: Response): Promise<void> {
  const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
  if (refreshToken) {
    await revokeRefreshToken(refreshToken);
  } else {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      throw new UnauthorizedError("Authentication required");
    }
    const payload = verifyAccessToken(header.slice("Bearer ".length).trim());
    await revokeSessionForUser(payload.sid, payload.sub);
  }
  res.clearCookie(REFRESH_COOKIE_NAME, { ...refreshCookieOptions(), maxAge: undefined });
  res.status(204).send();
}

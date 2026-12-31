import crypto from "node:crypto";
import { prisma } from "../../lib/prisma.js";
import {
  ConflictError,
  UnauthorizedError,
} from "../../lib/errors.js";
import { hashPassword, verifyPassword } from "../../lib/password.js";
import {
  generateRefreshToken,
  hashToken,
  refreshExpiryDate,
  signAccessToken,
} from "../../lib/tokens.js";
import { env } from "../../config/env.js";
import { toUserDto, type UserDto } from "../users/dto.js";
import type { LoginInput, RegisterInput } from "./schemas.js";

export type AuthResult = {
  user: UserDto;
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
};

export async function registerUser(input: RegisterInput): Promise<UserDto> {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) {
    throw new ConflictError("An account with this email already exists", "EMAIL_IN_USE");
  }
  const passwordHash = await hashPassword(input.password);
  const user = await prisma.user.create({
    data: { email: input.email, name: input.name, passwordHash },
  });
  return toUserDto(user);
}

export async function loginUser(input: LoginInput): Promise<AuthResult> {
  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user) {
    // Perform a comparable hash check to reduce account enumeration timing signals.
    await verifyPassword(input.password, "$2a$12$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidin");
    throw new UnauthorizedError("Invalid email or password", "INVALID_CREDENTIALS");
  }
  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
    throw new UnauthorizedError("Invalid email or password", "INVALID_CREDENTIALS");
  }

  const refreshToken = generateRefreshToken();
  const session = await prisma.refreshSession.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(refreshToken),
      familyId: crypto.randomUUID(),
      expiresAt: refreshExpiryDate(),
    },
  });

  return {
    user: toUserDto(user),
    accessToken: signAccessToken(user.id, session.id),
    expiresIn: env.JWT_ACCESS_TTL_SECONDS,
    refreshToken,
  };
}

export async function refreshSession(refreshToken: string | undefined): Promise<AuthResult> {
  if (!refreshToken) {
    throw new UnauthorizedError("Refresh session required", "INVALID_REFRESH_TOKEN");
  }

  const session = await prisma.refreshSession.findUnique({
    where: { tokenHash: hashToken(refreshToken) },
    include: { user: true },
  });

  if (!session || session.expiresAt <= new Date()) {
    throw new UnauthorizedError("Refresh session is invalid or expired", "INVALID_REFRESH_TOKEN");
  }

  if (session.revokedAt !== null) {
    // Reuse of a rotated token: revoke the entire session family.
    await prisma.refreshSession.updateMany({
      where: { familyId: session.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw new UnauthorizedError("Refresh session is invalid or expired", "INVALID_REFRESH_TOKEN");
  }

  const newToken = generateRefreshToken();
  const newTokenHash = hashToken(newToken);

  const rotated = await prisma.$transaction(async (tx) => {
    const updated = await tx.refreshSession.updateMany({
      where: { id: session.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (updated.count === 0) return null;
    return tx.refreshSession.create({
      data: {
        userId: session.userId,
        tokenHash: newTokenHash,
        familyId: session.familyId,
        expiresAt: refreshExpiryDate(),
      },
    });
  });

  if (!rotated) {
    await prisma.refreshSession.updateMany({
      where: { familyId: session.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw new UnauthorizedError("Refresh session is invalid or expired", "INVALID_REFRESH_TOKEN");
  }

  return {
    user: toUserDto(session.user),
    accessToken: signAccessToken(session.userId, rotated.id),
    expiresIn: env.JWT_ACCESS_TTL_SECONDS,
    refreshToken: newToken,
  };
}

export async function revokeRefreshToken(refreshToken: string): Promise<void> {
  await prisma.refreshSession.updateMany({
    where: { tokenHash: hashToken(refreshToken), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function revokeSessionForUser(sessionId: string, userId: string): Promise<void> {
  await prisma.refreshSession.updateMany({
    where: { id: sessionId, userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

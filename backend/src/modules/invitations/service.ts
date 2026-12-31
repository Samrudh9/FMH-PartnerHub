import crypto from "node:crypto";
import type { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../lib/prisma.js";
import { ConflictError, ForbiddenError, NotFoundError } from "../../lib/errors.js";
import {
  assertWorkspaceAdmin,
  createNotification,
  recordAudit,
  recordWorkspaceActivity,
} from "../../lib/access.js";
import { hashToken } from "../../lib/tokens.js";
import {
  paginationArgs,
  toPagination,
  type PaginationDto,
} from "../../lib/pagination.js";
import { toInvitationDto, toWorkspaceMemberDto, type InvitationDto, type WorkspaceMemberDto } from "../workspaces/service.js";
import type { CreateInvitationInput, ListInvitationsQuery } from "../workspaces/schemas.js";

export async function createInvitation(
  actorUserId: string,
  workspaceId: string,
  input: CreateInvitationInput,
): Promise<{ invitation: InvitationDto; invitationToken: string }> {
  await assertWorkspaceAdmin(actorUserId, workspaceId);
  const workspace = await prisma.workspace.findUnique({ where: { id: workspaceId } });
  if (!workspace) throw new NotFoundError("Workspace not found");
  if (workspace.status !== "ACTIVE") {
    throw new ConflictError("Cannot invite members to an archived workspace", "WORKSPACE_ARCHIVED");
  }

  const invitedUser = await prisma.user.findUnique({ where: { email: input.email } });
  if (invitedUser) {
    const existingMember = await prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId: invitedUser.id } },
    });
    if (existingMember) {
      throw new ConflictError("User is already a workspace member", "ALREADY_MEMBER");
    }
  }

  // Lazily expire stale pending invitations before duplicate check.
  await prisma.workspaceInvitation.updateMany({
    where: { workspaceId, invitedEmail: input.email, status: "PENDING", expiresAt: { lte: new Date() } },
    data: { status: "EXPIRED" },
  });
  const pending = await prisma.workspaceInvitation.findFirst({
    where: { workspaceId, invitedEmail: input.email, status: "PENDING", expiresAt: { gt: new Date() } },
  });
  if (pending) {
    throw new ConflictError("A pending invitation already exists for this email", "INVITATION_EXISTS");
  }

  const token = crypto.randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000);

  const invitation = await prisma.$transaction(async (tx) => {
    const created = await tx.workspaceInvitation.create({
      data: {
        workspaceId,
        invitedEmail: input.email,
        invitedUserId: invitedUser?.id ?? null,
        role: input.role,
        tokenHash: hashToken(token),
        expiresAt,
        createdByUserId: actorUserId,
      },
    });
    await recordWorkspaceActivity(tx, {
      workspaceId,
      actorUserId,
      action: "INVITATION_CREATED",
      entityType: "WorkspaceInvitation",
      entityId: created.id,
      metadata: { invitedEmail: input.email, role: input.role },
    });
    await recordAudit(tx, {
      actorUserId,
      action: "WORKSPACE_INVITATION_CREATED",
      entityType: "WorkspaceInvitation",
      entityId: created.id,
      metadata: { workspaceId, invitedEmail: input.email, role: input.role },
    });
    if (invitedUser) {
      await createNotification(tx, {
        userId: invitedUser.id,
        type: "INVITATION_RECEIVED",
        title: "Workspace invitation",
        message: `You have been invited to join workspace "${workspace.name}"`,
        data: { invitationId: created.id, workspaceId },
      });
    }
    return created;
  });

  return { invitation: toInvitationDto(invitation), invitationToken: token };
}

async function getRecipientUser(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new NotFoundError("User not found");
  return user;
}

function assertRecipient(
  invitation: { invitedEmail: string; invitedUserId: string | null },
  user: { id: string; email: string },
): void {
  if (
    invitation.invitedEmail !== user.email ||
    (invitation.invitedUserId !== null && invitation.invitedUserId !== user.id)
  ) {
    throw new ForbiddenError("Invitation is not addressed to this user", "INVITATION_RECIPIENT_MISMATCH");
  }
}

export async function acceptInvitation(
  actorUserId: string,
  invitationId: string,
  token: string,
): Promise<{ invitation: InvitationDto; membership: WorkspaceMemberDto }> {
  const user = await getRecipientUser(actorUserId);
  const invitation = await prisma.workspaceInvitation.findUnique({
    where: { id: invitationId },
    include: { workspace: true },
  });
  if (!invitation) throw new NotFoundError("Invitation not found");

  assertRecipient(invitation, user);
  if (invitation.tokenHash !== hashToken(token)) {
    throw new ForbiddenError("Invalid invitation token", "INVALID_INVITATION_TOKEN");
  }

  const now = new Date();
  if (invitation.status === "PENDING" && invitation.expiresAt <= now) {
    await prisma.workspaceInvitation.updateMany({
      where: { id: invitationId, status: "PENDING" },
      data: { status: "EXPIRED" },
    });
    throw new ConflictError("Invitation has expired", "INVITATION_EXPIRED");
  }
  if (invitation.status !== "PENDING") {
    throw new ConflictError("Invitation is no longer pending", "INVITATION_NOT_PENDING");
  }
  if (invitation.workspace.status !== "ACTIVE") {
    throw new ConflictError("Workspace is not active", "WORKSPACE_ARCHIVED");
  }

  const existingMember = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId: invitation.workspaceId, userId: actorUserId } },
  });
  if (existingMember) {
    throw new ConflictError("User is already a workspace member", "ALREADY_MEMBER");
  }

  const result = await prisma.$transaction(async (tx) => {
    const claimed = await tx.workspaceInvitation.updateMany({
      where: {
        id: invitationId,
        status: "PENDING",
        tokenHash: hashToken(token),
        invitedEmail: user.email,
        expiresAt: { gt: now },
        workspace: { status: "ACTIVE" },
      },
      data: { status: "ACCEPTED", acceptedAt: now, invitedUserId: actorUserId },
    });
    if (claimed.count !== 1) {
      throw new ConflictError("Invitation is no longer pending", "INVITATION_NOT_PENDING");
    }

    const member = await tx.workspaceMember.create({
      data: {
        workspaceId: invitation.workspaceId,
        userId: actorUserId,
        role: invitation.role,
      },
      include: { user: true },
    });
    await recordWorkspaceActivity(tx, {
      workspaceId: invitation.workspaceId,
      actorUserId,
      action: "INVITATION_ACCEPTED",
      entityType: "WorkspaceInvitation",
      entityId: invitationId,
      metadata: { invitedEmail: invitation.invitedEmail, role: invitation.role },
    });
    await recordAudit(tx, {
      actorUserId,
      action: "WORKSPACE_INVITATION_ACCEPTED",
      entityType: "WorkspaceInvitation",
      entityId: invitationId,
      metadata: { workspaceId: invitation.workspaceId, userId: actorUserId, role: invitation.role },
    });
    if (invitation.createdByUserId !== actorUserId) {
      await createNotification(tx, {
        userId: invitation.createdByUserId,
        type: "INVITATION_ACCEPTED",
        title: "Invitation accepted",
        message: `${user.name} accepted the workspace invitation`,
        data: { invitationId, workspaceId: invitation.workspaceId },
      });
    }
    const updatedInvitation = await tx.workspaceInvitation.findUniqueOrThrow({
      where: { id: invitationId },
    });
    return { updatedInvitation, member };
  });

  return {
    invitation: toInvitationDto(result.updatedInvitation),
    membership: toWorkspaceMemberDto(result.member),
  };
}

export async function rejectInvitation(
  actorUserId: string,
  invitationId: string,
): Promise<InvitationDto> {
  const user = await getRecipientUser(actorUserId);
  const invitation = await prisma.workspaceInvitation.findUnique({ where: { id: invitationId } });
  if (!invitation) throw new NotFoundError("Invitation not found");
  assertRecipient(invitation, user);

  const now = new Date();
  if (invitation.status === "PENDING" && invitation.expiresAt <= now) {
    await prisma.workspaceInvitation.updateMany({
      where: { id: invitationId, status: "PENDING" },
      data: { status: "EXPIRED" },
    });
    throw new ConflictError("Invitation has expired", "INVITATION_EXPIRED");
  }
  if (invitation.status !== "PENDING") {
    throw new ConflictError("Invitation is no longer pending", "INVITATION_NOT_PENDING");
  }

  const result = await prisma.$transaction(async (tx) => {
    const claimed = await tx.workspaceInvitation.updateMany({
      where: { id: invitationId, status: "PENDING", invitedEmail: user.email, expiresAt: { gt: now } },
      data: { status: "REJECTED", rejectedAt: now },
    });
    if (claimed.count !== 1) {
      throw new ConflictError("Invitation is no longer pending", "INVITATION_NOT_PENDING");
    }
    await recordWorkspaceActivity(tx, {
      workspaceId: invitation.workspaceId,
      actorUserId,
      action: "INVITATION_REJECTED",
      entityType: "WorkspaceInvitation",
      entityId: invitationId,
    });
    await recordAudit(tx, {
      actorUserId,
      action: "WORKSPACE_INVITATION_REJECTED",
      entityType: "WorkspaceInvitation",
      entityId: invitationId,
      metadata: { workspaceId: invitation.workspaceId },
    });
    return tx.workspaceInvitation.findUniqueOrThrow({ where: { id: invitationId } });
  });
  return toInvitationDto(result);
}

export async function revokeInvitation(
  actorUserId: string,
  invitationId: string,
): Promise<InvitationDto> {
  const invitation = await prisma.workspaceInvitation.findUnique({
    where: { id: invitationId },
    include: { workspace: { include: { members: { where: { userId: actorUserId } } } } },
  });
  if (!invitation) throw new NotFoundError("Invitation not found");

  const membership = invitation.workspace.members[0];
  const isAdmin = membership && (membership.role === "OWNER" || membership.role === "ADMIN");
  const isCreator = invitation.createdByUserId === actorUserId;
  if (!isAdmin && !isCreator) {
    if (!membership) throw new NotFoundError("Invitation not found");
    throw new ForbiddenError("Only workspace admins or the inviter can revoke an invitation");
  }

  const now = new Date();
  if (invitation.status === "PENDING" && invitation.expiresAt <= now) {
    await prisma.workspaceInvitation.updateMany({
      where: { id: invitationId, status: "PENDING" },
      data: { status: "EXPIRED" },
    });
    throw new ConflictError("Invitation has already expired", "INVITATION_EXPIRED");
  }
  if (invitation.status !== "PENDING") {
    throw new ConflictError("Invitation is no longer pending", "INVITATION_NOT_PENDING");
  }

  const result = await prisma.$transaction(async (tx) => {
    const claimed = await tx.workspaceInvitation.updateMany({
      where: { id: invitationId, status: "PENDING" },
      data: { status: "REVOKED", revokedAt: now },
    });
    if (claimed.count !== 1) {
      throw new ConflictError("Invitation is no longer pending", "INVITATION_NOT_PENDING");
    }
    await recordWorkspaceActivity(tx, {
      workspaceId: invitation.workspaceId,
      actorUserId,
      action: "INVITATION_REVOKED",
      entityType: "WorkspaceInvitation",
      entityId: invitationId,
    });
    await recordAudit(tx, {
      actorUserId,
      action: "WORKSPACE_INVITATION_REVOKED",
      entityType: "WorkspaceInvitation",
      entityId: invitationId,
      metadata: { workspaceId: invitation.workspaceId },
    });
    return tx.workspaceInvitation.findUniqueOrThrow({ where: { id: invitationId } });
  });
  return toInvitationDto(result);
}

export async function listInvitations(
  userId: string,
  query: ListInvitationsQuery,
): Promise<{ items: InvitationDto[]; pagination: PaginationDto }> {
  const user = await getRecipientUser(userId);
  const where: Prisma.WorkspaceInvitationWhereInput = {
    AND: [
      {
        OR: [
          { invitedEmail: user.email },
          { invitedUserId: userId },
          { createdByUserId: userId },
          {
            workspace: {
              members: {
                some: { userId, role: { in: ["OWNER", "ADMIN"] } },
              },
            },
          },
        ],
      },
      ...(query.workspaceId ? [{ workspaceId: query.workspaceId }] : []),
      ...(query.status ? [{ status: query.status }] : []),
    ],
  };

  const [items, total] = await Promise.all([
    prisma.workspaceInvitation.findMany({
      where,
      orderBy: { createdAt: "desc" },
      ...paginationArgs(query),
    }),
    prisma.workspaceInvitation.count({ where }),
  ]);
  return {
    items: items.map(toInvitationDto),
    pagination: toPagination(query.page, query.limit, total),
  };
}

import type {
  Workspace,
  WorkspaceInvitation,
  WorkspaceMember,
  User,
  WorkspaceActivity,
} from "../../generated/prisma/client.js";
import { prisma } from "../../lib/prisma.js";
import { ConflictError, ForbiddenError, NotFoundError } from "../../lib/errors.js";
import {
  assertPartnershipAccess,
  assertWorkspaceAccess,
  assertWorkspaceAdmin,
  recordAudit,
  recordWorkspaceActivity,
} from "../../lib/access.js";
import {
  paginationArgs,
  toPagination,
  type PaginationDto,
  type PaginationInput,
} from "../../lib/pagination.js";
import type {
  CreateWorkspaceInput,
  UpdateWorkspaceInput,
  UpdateWorkspaceMemberInput,
} from "./schemas.js";

export type WorkspaceDto = {
  id: string;
  partnershipId: string;
  name: string;
  description: string | null;
  status: string;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
};

export type WorkspaceWithRoleDto = WorkspaceDto & { role: string };

export type WorkspaceMemberDto = {
  id: string;
  userId: string;
  name: string;
  email: string;
  role: string;
  joinedAt: string;
};

export type WorkspaceActivityDto = {
  id: string;
  actorUserId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: unknown;
  createdAt: string;
};

export type InvitationDto = {
  id: string;
  workspaceId: string;
  invitedEmail: string;
  invitedUserId: string | null;
  role: string;
  status: string;
  expiresAt: string;
  createdByUserId: string;
  acceptedAt: string | null;
  rejectedAt: string | null;
  revokedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export function toWorkspaceDto(workspace: Workspace): WorkspaceDto {
  return {
    id: workspace.id,
    partnershipId: workspace.partnershipId,
    name: workspace.name,
    description: workspace.description,
    status: workspace.status,
    createdByUserId: workspace.createdByUserId,
    createdAt: workspace.createdAt.toISOString(),
    updatedAt: workspace.updatedAt.toISOString(),
  };
}

export function toWorkspaceWithRoleDto(workspace: Workspace, role: string): WorkspaceWithRoleDto {
  return { ...toWorkspaceDto(workspace), role };
}

export function toWorkspaceMemberDto(member: WorkspaceMember & { user: User }): WorkspaceMemberDto {
  return {
    id: member.id,
    userId: member.userId,
    name: member.user.name,
    email: member.user.email,
    role: member.role,
    joinedAt: member.createdAt.toISOString(),
  };
}

export function toWorkspaceActivityDto(activity: WorkspaceActivity): WorkspaceActivityDto {
  return {
    id: activity.id,
    actorUserId: activity.actorUserId,
    action: activity.action,
    entityType: activity.entityType,
    entityId: activity.entityId,
    metadata: activity.metadata,
    createdAt: activity.createdAt.toISOString(),
  };
}

export function toInvitationDto(invitation: WorkspaceInvitation): InvitationDto {
  return {
    id: invitation.id,
    workspaceId: invitation.workspaceId,
    invitedEmail: invitation.invitedEmail,
    invitedUserId: invitation.invitedUserId,
    role: invitation.role,
    status: invitation.status,
    expiresAt: invitation.expiresAt.toISOString(),
    createdByUserId: invitation.createdByUserId,
    acceptedAt: invitation.acceptedAt ? invitation.acceptedAt.toISOString() : null,
    rejectedAt: invitation.rejectedAt ? invitation.rejectedAt.toISOString() : null,
    revokedAt: invitation.revokedAt ? invitation.revokedAt.toISOString() : null,
    createdAt: invitation.createdAt.toISOString(),
    updatedAt: invitation.updatedAt.toISOString(),
  };
}

export async function createWorkspace(
  userId: string,
  partnershipId: string,
  input: CreateWorkspaceInput,
): Promise<WorkspaceWithRoleDto> {
  const { partnership } = await assertPartnershipAccess(userId, partnershipId);
  if (!partnership.partnerOrganisationId) {
    throw new ConflictError(
      "Partnership must include a partner organisation before creating a workspace",
      "PARTNER_REQUIRED",
    );
  }
  const existing = await prisma.workspace.findUnique({ where: { partnershipId } });
  if (existing) {
    throw new ConflictError("A workspace already exists for this partnership", "WORKSPACE_EXISTS");
  }

  const workspace = await prisma.$transaction(async (tx) => {
    const created = await tx.workspace.create({
      data: {
        partnershipId,
        name: input.name,
        description: input.description,
        createdByUserId: userId,
      },
    });
    await tx.workspaceMember.create({
      data: { workspaceId: created.id, userId, role: "OWNER" },
    });
    await recordWorkspaceActivity(tx, {
      workspaceId: created.id,
      actorUserId: userId,
      action: "WORKSPACE_CREATED",
      entityType: "Workspace",
      entityId: created.id,
    });
    await recordAudit(tx, {
      actorUserId: userId,
      action: "WORKSPACE_CREATED",
      entityType: "Workspace",
      entityId: created.id,
      metadata: { partnershipId },
    });
    return created;
  });
  return toWorkspaceWithRoleDto(workspace, "OWNER");
}

export async function listWorkspaces(
  userId: string,
  pagination: PaginationInput,
): Promise<{ items: WorkspaceWithRoleDto[]; pagination: PaginationDto }> {
  const where = { userId };
  const [memberships, total] = await Promise.all([
    prisma.workspaceMember.findMany({
      where,
      include: { workspace: true },
      orderBy: { createdAt: "desc" },
      ...paginationArgs(pagination),
    }),
    prisma.workspaceMember.count({ where }),
  ]);
  return {
    items: memberships.map((membership) =>
      toWorkspaceWithRoleDto(membership.workspace, membership.role),
    ),
    pagination: toPagination(pagination.page, pagination.limit, total),
  };
}

export async function getWorkspace(
  userId: string,
  workspaceId: string,
): Promise<WorkspaceWithRoleDto> {
  const membership = await assertWorkspaceAccess(userId, workspaceId);
  return toWorkspaceWithRoleDto(membership.workspace, membership.role);
}

export async function updateWorkspace(
  userId: string,
  workspaceId: string,
  input: UpdateWorkspaceInput,
): Promise<WorkspaceWithRoleDto> {
  const membership = await assertWorkspaceAdmin(userId, workspaceId);
  if (membership.workspace.status === "ARCHIVED" && input.status !== "ACTIVE") {
    throw new ConflictError("Archived workspaces are read-only", "WORKSPACE_ARCHIVED");
  }
  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.workspace.update({
      where: { id: workspaceId },
      data: {
        name: input.name,
        description: input.description,
        status: input.status,
      },
    });
    await recordWorkspaceActivity(tx, {
      workspaceId,
      actorUserId: userId,
      action: input.status === "ARCHIVED" ? "WORKSPACE_ARCHIVED" : "WORKSPACE_UPDATED",
      entityType: "Workspace",
      entityId: workspaceId,
      metadata: { fields: Object.keys(input) },
    });
    await recordAudit(tx, {
      actorUserId: userId,
      action: "WORKSPACE_UPDATED",
      entityType: "Workspace",
      entityId: workspaceId,
      metadata: { fields: Object.keys(input) },
    });
    return result;
  });
  return toWorkspaceWithRoleDto(updated, membership.role);
}

export async function listWorkspaceActivity(
  userId: string,
  workspaceId: string,
  pagination: PaginationInput,
): Promise<{ items: WorkspaceActivityDto[]; pagination: PaginationDto }> {
  await assertWorkspaceAccess(userId, workspaceId);
  const where = { workspaceId };
  const [items, total] = await Promise.all([
    prisma.workspaceActivity.findMany({
      where,
      orderBy: { createdAt: "desc" },
      ...paginationArgs(pagination),
    }),
    prisma.workspaceActivity.count({ where }),
  ]);
  return {
    items: items.map(toWorkspaceActivityDto),
    pagination: toPagination(pagination.page, pagination.limit, total),
  };
}

export async function listWorkspaceMembers(
  userId: string,
  workspaceId: string,
  pagination: PaginationInput,
): Promise<{ items: WorkspaceMemberDto[]; pagination: PaginationDto }> {
  await assertWorkspaceAccess(userId, workspaceId);
  const where = { workspaceId };
  const [members, total] = await Promise.all([
    prisma.workspaceMember.findMany({
      where,
      include: { user: true },
      orderBy: { createdAt: "asc" },
      ...paginationArgs(pagination),
    }),
    prisma.workspaceMember.count({ where }),
  ]);
  return {
    items: members.map(toWorkspaceMemberDto),
    pagination: toPagination(pagination.page, pagination.limit, total),
  };
}

export async function updateWorkspaceMemberRole(
  actorUserId: string,
  workspaceId: string,
  targetUserId: string,
  input: UpdateWorkspaceMemberInput,
): Promise<WorkspaceMemberDto> {
  const actor = await assertWorkspaceAccess(actorUserId, workspaceId);
  if (actor.role !== "OWNER" && actor.role !== "ADMIN") {
    throw new ForbiddenError("Only workspace owners and admins can manage members");
  }

  const target = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId: targetUserId } },
    include: { user: true },
  });
  if (!target) throw new NotFoundError("Workspace member not found");

  if (actor.role === "ADMIN") {
    if (target.role === "OWNER" || target.role === "ADMIN" || input.role === "OWNER") {
      throw new ForbiddenError("Only workspace owners can manage owners and admins");
    }
  }
  if (target.role === "OWNER" && input.role !== "OWNER") {
    const ownerCount = await prisma.workspaceMember.count({
      where: { workspaceId, role: "OWNER" },
    });
    if (ownerCount <= 1) {
      throw new ConflictError("Workspace must have at least one owner", "LAST_OWNER");
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.workspaceMember.update({
      where: { id: target.id },
      data: { role: input.role },
      include: { user: true },
    });
    await recordWorkspaceActivity(tx, {
      workspaceId,
      actorUserId,
      action: "MEMBER_ROLE_UPDATED",
      entityType: "WorkspaceMember",
      entityId: target.id,
      metadata: { userId: targetUserId, from: target.role, to: input.role },
    });
    await recordAudit(tx, {
      actorUserId,
      action: "WORKSPACE_MEMBER_ROLE_UPDATED",
      entityType: "WorkspaceMember",
      entityId: target.id,
      metadata: { workspaceId, userId: targetUserId, from: target.role, to: input.role },
    });
    return result;
  });
  return toWorkspaceMemberDto(updated);
}

export async function removeWorkspaceMember(
  actorUserId: string,
  workspaceId: string,
  targetUserId: string,
): Promise<void> {
  const actor = await assertWorkspaceAccess(actorUserId, workspaceId);
  const isSelf = actorUserId === targetUserId;
  if (!isSelf && actor.role !== "OWNER" && actor.role !== "ADMIN") {
    throw new ForbiddenError("Only workspace owners and admins can remove members");
  }

  const target = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId: targetUserId } },
  });
  if (!target) throw new NotFoundError("Workspace member not found");

  if (actor.role === "ADMIN" && target.role === "OWNER") {
    throw new ForbiddenError("Admins cannot remove workspace owners");
  }
  if (actor.role === "ADMIN" && target.role === "ADMIN" && !isSelf) {
    throw new ForbiddenError("Admins cannot remove other admins");
  }
  if (target.role === "OWNER") {
    const ownerCount = await prisma.workspaceMember.count({
      where: { workspaceId, role: "OWNER" },
    });
    if (ownerCount <= 1) {
      throw new ConflictError("Workspace must have at least one owner", "LAST_OWNER");
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.workspaceMember.delete({ where: { id: target.id } });
    await recordWorkspaceActivity(tx, {
      workspaceId,
      actorUserId,
      action: "MEMBER_REMOVED",
      entityType: "WorkspaceMember",
      entityId: target.id,
      metadata: { userId: targetUserId, role: target.role },
    });
    await recordAudit(tx, {
      actorUserId,
      action: "WORKSPACE_MEMBER_REMOVED",
      entityType: "WorkspaceMember",
      entityId: target.id,
      metadata: { workspaceId, userId: targetUserId, role: target.role },
    });
  });
}

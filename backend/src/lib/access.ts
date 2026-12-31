import type { Prisma } from "../generated/prisma/client.js";
import { prisma } from "./prisma.js";
import { ForbiddenError, NotFoundError } from "./errors.js";

export type Db = Pick<Prisma.TransactionClient, "workspaceActivity" | "auditLog" | "notification">;

const orgManagers = new Set(["OWNER", "ADMIN"]);
const workspaceAdmins = new Set(["OWNER", "ADMIN"]);
const workspaceEditors = new Set(["OWNER", "ADMIN", "MEMBER"]);

export async function getOrganisationMembership(userId: string, organisationId: string) {
  return prisma.organisationMember.findUnique({
    where: { organisationId_userId: { organisationId, userId } },
  });
}

export async function assertOrganisationMember(userId: string, organisationId: string) {
  const membership = await getOrganisationMembership(userId, organisationId);
  if (!membership) throw new NotFoundError("Organisation not found");
  return membership;
}

export async function assertOrganisationManager(userId: string, organisationId: string) {
  const membership = await assertOrganisationMember(userId, organisationId);
  if (!orgManagers.has(membership.role)) {
    throw new ForbiddenError("Only organisation owners and admins can perform this action");
  }
  return membership;
}

export async function getPartnershipAccess(userId: string, partnershipId: string) {
  const partnership = await prisma.partnership.findUnique({
    where: { id: partnershipId },
    include: { ownerOrganisation: true, partnerOrganisation: true },
  });
  if (!partnership) throw new NotFoundError("Partnership not found");

  const orgIds = [partnership.ownerOrganisationId];
  if (partnership.partnerOrganisationId) orgIds.push(partnership.partnerOrganisationId);

  const memberships = await prisma.organisationMember.findMany({
    where: { userId, organisationId: { in: orgIds } },
  });
  if (memberships.length === 0) throw new NotFoundError("Partnership not found");

  const canManage = memberships.some((membership) => orgManagers.has(membership.role));
  return { partnership, memberships, canManage };
}

export async function assertPartnershipAccess(userId: string, partnershipId: string) {
  return getPartnershipAccess(userId, partnershipId);
}

export async function assertPartnershipManager(userId: string, partnershipId: string) {
  const access = await getPartnershipAccess(userId, partnershipId);
  if (!access.canManage) {
    throw new ForbiddenError("Only owners and admins of a participating organisation can perform this action");
  }
  return access;
}

export async function assertWorkspaceAccess(userId: string, workspaceId: string) {
  const membership = await prisma.workspaceMember.findUnique({
    where: { workspaceId_userId: { workspaceId, userId } },
    include: { workspace: { include: { partnership: true } } },
  });
  if (!membership) throw new NotFoundError("Workspace not found");
  return membership;
}

export async function assertWorkspaceRoles(
  userId: string,
  workspaceId: string,
  allowed: Array<"OWNER" | "ADMIN" | "MEMBER" | "VIEWER">,
) {
  const membership = await assertWorkspaceAccess(userId, workspaceId);
  if (!allowed.includes(membership.role)) {
    throw new ForbiddenError("You do not have permission to perform this action in this workspace");
  }
  return membership;
}

export async function assertWorkspaceEditor(userId: string, workspaceId: string) {
  const membership = await assertWorkspaceAccess(userId, workspaceId);
  if (!workspaceEditors.has(membership.role)) {
    throw new ForbiddenError("Workspace viewers cannot modify workspace content");
  }
  return membership;
}

export async function assertWorkspaceEditorOrAssignee(
  userId: string,
  workspaceId: string,
  assigneeUserId: string | null,
) {
  const membership = await assertWorkspaceAccess(userId, workspaceId);
  if (workspaceEditors.has(membership.role)) return membership;
  if (assigneeUserId === userId) return membership;
  throw new ForbiddenError("Only workspace editors or the task assignee can modify this task");
}

export async function assertWorkspaceAdmin(userId: string, workspaceId: string) {
  const membership = await assertWorkspaceAccess(userId, workspaceId);
  if (!workspaceAdmins.has(membership.role)) {
    throw new ForbiddenError("Only workspace owners and admins can perform this action");
  }
  return membership;
}

export async function recordWorkspaceActivity(
  db: Db,
  input: {
    workspaceId: string;
    actorUserId?: string | null;
    action: string;
    entityType: string;
    entityId?: string | null;
    metadata?: Prisma.InputJsonValue;
  },
): Promise<void> {
  await db.workspaceActivity.create({
    data: {
      workspaceId: input.workspaceId,
      actorUserId: input.actorUserId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      metadata: input.metadata,
    },
  });
}

export async function recordAudit(
  db: Db,
  input: {
    actorUserId?: string | null;
    action: string;
    entityType: string;
    entityId: string;
    metadata?: Prisma.InputJsonValue;
  },
): Promise<void> {
  await db.auditLog.create({
    data: {
      actorUserId: input.actorUserId ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      metadata: input.metadata,
    },
  });
}

export async function createNotification(
  db: Db,
  input: {
    userId: string;
    type: string;
    title: string;
    message: string;
    data?: Prisma.InputJsonValue;
  },
): Promise<void> {
  await db.notification.create({
    data: {
      userId: input.userId,
      type: input.type,
      title: input.title,
      message: input.message,
      data: input.data,
    },
  });
}

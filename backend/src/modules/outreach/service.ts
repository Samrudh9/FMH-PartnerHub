import type { FollowUp, OutreachActivity } from "../../generated/prisma/client.js";
import { prisma } from "../../lib/prisma.js";
import { ForbiddenError, NotFoundError } from "../../lib/errors.js";
import {
  assertOrganisationMember,
  assertPartnershipAccess,
  createNotification,
  recordAudit,
} from "../../lib/access.js";
import {
  paginationArgs,
  toPagination,
  type PaginationDto,
} from "../../lib/pagination.js";
import type {
  CreateFollowUpInput,
  CreateOutreachInput,
  ListFollowUpsQuery,
  ListOutreachQuery,
  UpdateFollowUpInput,
  UpdateOutreachInput,
} from "./schemas.js";

export type OutreachDto = {
  id: string;
  organisationId: string | null;
  partnershipId: string | null;
  type: string;
  subject: string;
  notes: string | null;
  occurredAt: string;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
};

export type FollowUpDto = {
  id: string;
  title: string;
  notes: string | null;
  dueAt: string | null;
  status: string;
  assignedToUserId: string | null;
  outreachActivityId: string | null;
  organisationId: string | null;
  partnershipId: string | null;
  createdByUserId: string;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

function toOutreachDto(activity: OutreachActivity): OutreachDto {
  return {
    id: activity.id,
    organisationId: activity.organisationId,
    partnershipId: activity.partnershipId,
    type: activity.type,
    subject: activity.subject,
    notes: activity.notes,
    occurredAt: activity.occurredAt.toISOString(),
    createdByUserId: activity.createdByUserId,
    createdAt: activity.createdAt.toISOString(),
    updatedAt: activity.updatedAt.toISOString(),
  };
}

function toFollowUpDto(followUp: FollowUp): FollowUpDto {
  return {
    id: followUp.id,
    title: followUp.title,
    notes: followUp.notes,
    dueAt: followUp.dueAt ? followUp.dueAt.toISOString() : null,
    status: followUp.status,
    assignedToUserId: followUp.assignedToUserId,
    outreachActivityId: followUp.outreachActivityId,
    organisationId: followUp.organisationId,
    partnershipId: followUp.partnershipId,
    createdByUserId: followUp.createdByUserId,
    completedAt: followUp.completedAt ? followUp.completedAt.toISOString() : null,
    createdAt: followUp.createdAt.toISOString(),
    updatedAt: followUp.updatedAt.toISOString(),
  };
}

async function organisationIdsForUser(userId: string): Promise<string[]> {
  const memberships = await prisma.organisationMember.findMany({
    where: { userId },
    select: { organisationId: true },
  });
  return memberships.map((membership) => membership.organisationId);
}

async function accessiblePartnershipIds(organisationIds: string[]): Promise<string[]> {
  if (organisationIds.length === 0) return [];
  const partnerships = await prisma.partnership.findMany({
    where: {
      OR: [
        { ownerOrganisationId: { in: organisationIds } },
        { partnerOrganisationId: { in: organisationIds } },
      ],
    },
    select: { id: true },
  });
  return partnerships.map((partnership) => partnership.id);
}

async function assertScopeAccess(
  userId: string,
  input: { organisationId?: string | null; partnershipId?: string | null },
): Promise<void> {
  if (input.organisationId) {
    await assertOrganisationMember(userId, input.organisationId);
  }
  if (input.partnershipId) {
    await assertPartnershipAccess(userId, input.partnershipId);
  }
}

async function canManageScope(
  userId: string,
  scope: { organisationId: string | null; partnershipId: string | null; createdByUserId?: string },
): Promise<boolean> {
  if (scope.createdByUserId === userId) return true;
  if (scope.organisationId) {
    const membership = await prisma.organisationMember.findUnique({
      where: { organisationId_userId: { organisationId: scope.organisationId, userId } },
    });
    if (membership && (membership.role === "OWNER" || membership.role === "ADMIN")) return true;
  }
  if (scope.partnershipId) {
    try {
      const access = await assertPartnershipAccess(userId, scope.partnershipId);
      if (access.canManage) return true;
    } catch {
      // Not a participant; fall through.
    }
  }
  return false;
}

export async function createOutreach(
  userId: string,
  input: CreateOutreachInput,
): Promise<OutreachDto> {
  await assertScopeAccess(userId, input);
  const activity = await prisma.$transaction(async (tx) => {
    const created = await tx.outreachActivity.create({
      data: {
        organisationId: input.organisationId ?? null,
        partnershipId: input.partnershipId ?? null,
        type: input.type,
        subject: input.subject,
        notes: input.notes,
        occurredAt: input.occurredAt,
        createdByUserId: userId,
      },
    });
    await recordAudit(tx, {
      actorUserId: userId,
      action: "OUTREACH_CREATED",
      entityType: "OutreachActivity",
      entityId: created.id,
      metadata: {
        organisationId: created.organisationId,
        partnershipId: created.partnershipId,
        type: created.type,
      },
    });
    return created;
  });
  return toOutreachDto(activity);
}

export async function listOutreach(
  userId: string,
  query: ListOutreachQuery,
): Promise<{ items: OutreachDto[]; pagination: PaginationDto }> {
  if (query.organisationId) {
    await assertOrganisationMember(userId, query.organisationId);
  }
  if (query.partnershipId) {
    await assertPartnershipAccess(userId, query.partnershipId);
  }

  const organisationIds = await organisationIdsForUser(userId);
  const partnershipIds = await accessiblePartnershipIds(organisationIds);

  const scopeFilter = {
    OR: [
      { organisationId: { in: organisationIds } },
      { partnershipId: { in: partnershipIds } },
    ],
  };
  const extraFilters = [];
  if (query.organisationId) extraFilters.push({ organisationId: query.organisationId });
  if (query.partnershipId) extraFilters.push({ partnershipId: query.partnershipId });
  if (query.type) extraFilters.push({ type: query.type });
  if (query.from) extraFilters.push({ occurredAt: { gte: query.from } });
  if (query.to) extraFilters.push({ occurredAt: { lte: query.to } });

  const where = { AND: [scopeFilter, ...extraFilters] };
  const [items, total] = await Promise.all([
    prisma.outreachActivity.findMany({
      where,
      orderBy: { occurredAt: "desc" },
      ...paginationArgs(query),
    }),
    prisma.outreachActivity.count({ where }),
  ]);

  return {
    items: items.map(toOutreachDto),
    pagination: toPagination(query.page, query.limit, total),
  };
}

export async function updateOutreach(
  userId: string,
  activityId: string,
  input: UpdateOutreachInput,
): Promise<OutreachDto> {
  const activity = await prisma.outreachActivity.findUnique({ where: { id: activityId } });
  if (!activity) throw new NotFoundError("Outreach activity not found");

  // Read access check: members of scope may view but only managers/creator may edit.
  const readable = await (async () => {
    try {
      if (activity.organisationId) await assertOrganisationMember(userId, activity.organisationId);
      if (activity.partnershipId) await assertPartnershipAccess(userId, activity.partnershipId);
      return Boolean(activity.organisationId || activity.partnershipId);
    } catch {
      return false;
    }
  })();
  if (!readable) throw new NotFoundError("Outreach activity not found");
  const canAccess = await canManageScope(userId, activity);
  if (!canAccess) {
    throw new ForbiddenError("Only the creator or a scope manager can update this activity");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.outreachActivity.update({
      where: { id: activityId },
      data: {
        type: input.type,
        subject: input.subject,
        notes: input.notes,
        occurredAt: input.occurredAt,
      },
    });
    await recordAudit(tx, {
      actorUserId: userId,
      action: "OUTREACH_UPDATED",
      entityType: "OutreachActivity",
      entityId: activityId,
      metadata: { fields: Object.keys(input) },
    });
    return result;
  });
  return toOutreachDto(updated);
}

export async function createFollowUp(
  userId: string,
  input: CreateFollowUpInput,
): Promise<FollowUpDto> {
  let activity: OutreachActivity | null = null;
  if (input.outreachActivityId) {
    activity = await prisma.outreachActivity.findUnique({ where: { id: input.outreachActivityId } });
    if (!activity) throw new NotFoundError("Outreach activity not found");
    await assertScopeAccess(userId, activity);
  }
  await assertScopeAccess(userId, input);

  const scopeOrgIds = new Set<string>();
  if (input.organisationId) scopeOrgIds.add(input.organisationId);
  if (activity?.organisationId) scopeOrgIds.add(activity.organisationId);
  if (input.partnershipId) {
    const { partnership } = await assertPartnershipAccess(userId, input.partnershipId);
    scopeOrgIds.add(partnership.ownerOrganisationId);
    if (partnership.partnerOrganisationId) scopeOrgIds.add(partnership.partnerOrganisationId);
  }
  if (activity?.partnershipId) {
    const { partnership } = await assertPartnershipAccess(userId, activity.partnershipId);
    scopeOrgIds.add(partnership.ownerOrganisationId);
    if (partnership.partnerOrganisationId) scopeOrgIds.add(partnership.partnerOrganisationId);
  }

  if (input.assignedToUserId) {
    const user = await prisma.user.findUnique({ where: { id: input.assignedToUserId } });
    if (!user) throw new NotFoundError("Assigned user not found");
    const memberships = await prisma.organisationMember.findMany({
      where: { userId: input.assignedToUserId, organisationId: { in: [...scopeOrgIds] } },
    });
    if (memberships.length === 0) {
      throw new ForbiddenError("Assigned user must belong to a participating organisation");
    }
  }

  const followUp = await prisma.$transaction(async (tx) => {
    const created = await tx.followUp.create({
      data: {
        title: input.title,
        notes: input.notes,
        dueAt: input.dueAt ?? null,
        assignedToUserId: input.assignedToUserId,
        outreachActivityId: input.outreachActivityId,
        organisationId: input.organisationId ?? activity?.organisationId ?? null,
        partnershipId: input.partnershipId ?? activity?.partnershipId ?? null,
        createdByUserId: userId,
      },
    });
    if (input.assignedToUserId && input.assignedToUserId !== userId) {
      await createNotification(tx, {
        userId: input.assignedToUserId,
        type: "FOLLOW_UP_ASSIGNED",
        title: "Follow-up assigned",
        message: `You have been assigned a follow-up: ${created.title}`,
        data: { followUpId: created.id },
      });
    }
    await recordAudit(tx, {
      actorUserId: userId,
      action: "FOLLOW_UP_CREATED",
      entityType: "FollowUp",
      entityId: created.id,
    });
    return created;
  });

  return toFollowUpDto(followUp);
}

export async function listFollowUps(
  userId: string,
  query: ListFollowUpsQuery,
): Promise<{ items: FollowUpDto[]; pagination: PaginationDto }> {
  if (query.organisationId) await assertOrganisationMember(userId, query.organisationId);
  if (query.partnershipId) await assertPartnershipAccess(userId, query.partnershipId);

  const organisationIds = await organisationIdsForUser(userId);
  const partnershipIds = await accessiblePartnershipIds(organisationIds);

  const scopeFilter = {
    OR: [
      { organisationId: { in: organisationIds } },
      { partnershipId: { in: partnershipIds } },
      { assignedToUserId: userId },
      { createdByUserId: userId },
    ],
  };
  const extraFilters = [];
  if (query.organisationId) extraFilters.push({ organisationId: query.organisationId });
  if (query.partnershipId) extraFilters.push({ partnershipId: query.partnershipId });
  if (query.status) extraFilters.push({ status: query.status });
  if (query.mine) extraFilters.push({ assignedToUserId: userId });

  const where = { AND: [scopeFilter, ...extraFilters] };
  const [items, total] = await Promise.all([
    prisma.followUp.findMany({
      where,
      orderBy: [{ status: "asc" }, { dueAt: "asc" }, { createdAt: "desc" }],
      ...paginationArgs(query),
    }),
    prisma.followUp.count({ where }),
  ]);
  return {
    items: items.map(toFollowUpDto),
    pagination: toPagination(query.page, query.limit, total),
  };
}

export async function updateFollowUp(
  userId: string,
  followUpId: string,
  input: UpdateFollowUpInput,
): Promise<FollowUpDto> {
  const followUp = await prisma.followUp.findUnique({
    where: { id: followUpId },
    include: { outreachActivity: true },
  });
  if (!followUp) throw new NotFoundError("Follow-up not found");

  const scopeOrgId = followUp.organisationId ?? followUp.outreachActivity?.organisationId ?? null;
  const scopePartnershipId =
    followUp.partnershipId ?? followUp.outreachActivity?.partnershipId ?? null;

  const readable = await (async () => {
    if (followUp.assignedToUserId === userId || followUp.createdByUserId === userId) return true;
    try {
      if (scopeOrgId) await assertOrganisationMember(userId, scopeOrgId);
      if (scopePartnershipId) await assertPartnershipAccess(userId, scopePartnershipId);
      return Boolean(scopeOrgId || scopePartnershipId);
    } catch {
      return false;
    }
  })();
  if (!readable) throw new NotFoundError("Follow-up not found");

  const canManage = await canManageScope(userId, {
    organisationId: scopeOrgId,
    partnershipId: scopePartnershipId,
    createdByUserId: followUp.createdByUserId,
  });
  const isAssignee = followUp.assignedToUserId === userId;
  if (!canManage && !isAssignee) {
    throw new ForbiddenError("Only the assignee, creator or a scope manager can update this follow-up");
  }
  if (input.assignedToUserId !== undefined && !canManage) {
    throw new ForbiddenError("Only the creator or a scope manager can reassign this follow-up");
  }

  if (input.assignedToUserId) {
    const user = await prisma.user.findUnique({ where: { id: input.assignedToUserId } });
    if (!user) throw new NotFoundError("Assigned user not found");

    const scopeOrgIds = new Set<string>();
    if (scopeOrgId) scopeOrgIds.add(scopeOrgId);
    if (scopePartnershipId) {
      const partnership = await prisma.partnership.findUnique({
        where: { id: scopePartnershipId },
        select: { ownerOrganisationId: true, partnerOrganisationId: true },
      });
      if (partnership) {
        scopeOrgIds.add(partnership.ownerOrganisationId);
        if (partnership.partnerOrganisationId) scopeOrgIds.add(partnership.partnerOrganisationId);
      }
    }
    const memberships = await prisma.organisationMember.count({
      where: { userId: input.assignedToUserId, organisationId: { in: [...scopeOrgIds] } },
    });
    if (memberships === 0) {
      throw new ForbiddenError("Assigned user must belong to a participating organisation");
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const statusChangedToComplete =
      input.status === "COMPLETED" && followUp.status !== "COMPLETED";
    const result = await tx.followUp.update({
      where: { id: followUpId },
      data: {
        title: input.title,
        notes: input.notes,
        dueAt: input.dueAt,
        status: input.status,
        assignedToUserId: input.assignedToUserId,
        completedAt:
          input.status === undefined
            ? undefined
            : input.status === "COMPLETED"
              ? (followUp.completedAt ?? new Date())
              : null,
      },
    });
    if (
      input.assignedToUserId &&
      input.assignedToUserId !== followUp.assignedToUserId &&
      input.assignedToUserId !== userId
    ) {
      await createNotification(tx, {
        userId: input.assignedToUserId,
        type: "FOLLOW_UP_ASSIGNED",
        title: "Follow-up assigned",
        message: `You have been assigned a follow-up: ${result.title}`,
        data: { followUpId: result.id },
      });
    }
    await recordAudit(tx, {
      actorUserId: userId,
      action: statusChangedToComplete ? "FOLLOW_UP_COMPLETED" : "FOLLOW_UP_UPDATED",
      entityType: "FollowUp",
      entityId: followUpId,
      metadata: { fields: Object.keys(input) },
    });
    return result;
  });
  return toFollowUpDto(updated);
}

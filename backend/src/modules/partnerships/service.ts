import { prisma } from "../../lib/prisma.js";
import { ConflictError, NotFoundError } from "../../lib/errors.js";
import {
  assertPartnershipAccess,
  assertPartnershipManager,
  recordAudit,
} from "../../lib/access.js";
import {
  paginationArgs,
  toPagination,
  type PaginationDto,
} from "../../lib/pagination.js";
import { toPartnershipDto, toStageHistoryDto, type PartnershipDto, type StageHistoryDto } from "./dto.js";
import type {
  CreatePartnershipInput,
  CreateStageTransitionInput,
  ListPartnershipsQuery,
  UpdatePartnershipInput,
} from "./schemas.js";

async function assertUserInOrganisation(userId: string, organisationId: string): Promise<void> {
  const membership = await prisma.organisationMember.findUnique({
    where: { organisationId_userId: { organisationId, userId } },
  });
  if (!membership) throw new NotFoundError("Owner user must be a member of the organisation");
}

async function assertOrganisationExists(organisationId: string): Promise<void> {
  const org = await prisma.organisation.findUnique({ where: { id: organisationId } });
  if (!org) throw new NotFoundError("Organisation not found");
}

export async function createPartnership(
  userId: string,
  input: CreatePartnershipInput,
): Promise<PartnershipDto> {
  const membership = await prisma.organisationMember.findUnique({
    where: { organisationId_userId: { organisationId: input.ownerOrganisationId, userId } },
  });
  if (!membership) throw new NotFoundError("Organisation not found");

  if (input.partnerOrganisationId) {
    if (input.partnerOrganisationId === input.ownerOrganisationId) {
      throw new ConflictError("Owner and partner organisation must be different", "SAME_ORGANISATION");
    }
    await assertOrganisationExists(input.partnerOrganisationId);
  }

  const ownerUserId = input.ownerUserId ?? userId;
  await assertUserInOrganisation(ownerUserId, input.ownerOrganisationId);

  const partnership = await prisma.$transaction(async (tx) => {
    const created = await tx.partnership.create({
      data: {
        title: input.title,
        description: input.description,
        ownerOrganisationId: input.ownerOrganisationId,
        partnerOrganisationId: input.partnerOrganisationId ?? null,
        createdByUserId: userId,
        ownerUserId,
      },
    });
    await tx.partnershipStageHistory.create({
      data: {
        partnershipId: created.id,
        fromStage: null,
        toStage: created.stage,
        changedByUserId: userId,
        note: "Partnership created",
      },
    });
    await recordAudit(tx, {
      actorUserId: userId,
      action: "PARTNERSHIP_CREATED",
      entityType: "Partnership",
      entityId: created.id,
      metadata: { stage: created.stage },
    });
    return created;
  });

  return toPartnershipDto(partnership);
}

export async function listPartnerships(
  userId: string,
  query: ListPartnershipsQuery,
): Promise<{ items: PartnershipDto[]; pagination: PaginationDto }> {
  const memberships = await prisma.organisationMember.findMany({
    where: { userId },
    select: { organisationId: true },
  });
  const organisationIds = memberships.map((membership) => membership.organisationId);

  if (query.organisationId) {
    if (!organisationIds.includes(query.organisationId)) {
      throw new NotFoundError("Organisation not found");
    }
    organisationIds.splice(0, organisationIds.length, query.organisationId);
  }

  const where = {
    AND: [
      {
        OR: [
          { ownerOrganisationId: { in: organisationIds } },
          { partnerOrganisationId: { in: organisationIds } },
        ],
      },
      ...(query.stage ? [{ stage: query.stage }] : []),
      ...(query.q ? [{ title: { contains: query.q, mode: "insensitive" as const } }] : []),
    ],
  };

  const [items, total] = await Promise.all([
    prisma.partnership.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      ...paginationArgs(query),
    }),
    prisma.partnership.count({ where }),
  ]);

  return {
    items: items.map(toPartnershipDto),
    pagination: toPagination(query.page, query.limit, total),
  };
}

export async function getPartnership(
  userId: string,
  partnershipId: string,
): Promise<PartnershipDto & { stageHistory: StageHistoryDto[] }> {
  const { partnership } = await assertPartnershipAccess(userId, partnershipId);
  const history = await prisma.partnershipStageHistory.findMany({
    where: { partnershipId },
    orderBy: { createdAt: "desc" },
  });
  return { ...toPartnershipDto(partnership), stageHistory: history.map(toStageHistoryDto) };
}

export async function updatePartnership(
  userId: string,
  partnershipId: string,
  input: UpdatePartnershipInput,
): Promise<PartnershipDto> {
  const { partnership } = await assertPartnershipManager(userId, partnershipId);

  if (input.partnerOrganisationId) {
    if (input.partnerOrganisationId === partnership.ownerOrganisationId) {
      throw new ConflictError("Owner and partner organisation must be different", "SAME_ORGANISATION");
    }
    await assertOrganisationExists(input.partnerOrganisationId);
  }
  if (input.ownerUserId) {
    await assertUserInOrganisation(input.ownerUserId, partnership.ownerOrganisationId);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.partnership.update({
      where: { id: partnershipId },
      data: {
        title: input.title,
        description: input.description,
        ownerUserId: input.ownerUserId,
        partnerOrganisationId: input.partnerOrganisationId,
      },
    });
    await recordAudit(tx, {
      actorUserId: userId,
      action: "PARTNERSHIP_UPDATED",
      entityType: "Partnership",
      entityId: partnershipId,
      metadata: { fields: Object.keys(input) },
    });
    return result;
  });

  return toPartnershipDto(updated);
}

export async function transitionPartnershipStage(
  userId: string,
  partnershipId: string,
  input: CreateStageTransitionInput,
): Promise<{ partnership: PartnershipDto; transition: StageHistoryDto }> {
  const { partnership } = await assertPartnershipManager(userId, partnershipId);
  if (partnership.stage === input.stage) {
    throw new ConflictError("Partnership is already in this stage", "STAGE_UNCHANGED");
  }

  const result = await prisma.$transaction(async (tx) => {
    const updated = await tx.partnership.update({
      where: { id: partnershipId },
      data: { stage: input.stage },
    });
    const transition = await tx.partnershipStageHistory.create({
      data: {
        partnershipId,
        fromStage: partnership.stage,
        toStage: input.stage,
        note: input.note,
        changedByUserId: userId,
      },
    });
    await recordAudit(tx, {
      actorUserId: userId,
      action: "PARTNERSHIP_STAGE_CHANGED",
      entityType: "Partnership",
      entityId: partnershipId,
      metadata: { from: partnership.stage, to: input.stage },
    });
    return { updated, transition };
  });

  return {
    partnership: toPartnershipDto(result.updated),
    transition: toStageHistoryDto(result.transition),
  };
}

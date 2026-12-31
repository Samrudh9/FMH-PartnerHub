import { prisma } from "../../lib/prisma.js";
import { ConflictError, ForbiddenError, NotFoundError } from "../../lib/errors.js";
import { recordAudit } from "../../lib/access.js";
import {
  toOrganisationDto,
  toOrganisationMemberDto,
  toOrganisationWithRoleDto,
  toPagination,
  type OrganisationMemberDto,
  type OrganisationWithRoleDto,
  type PaginationDto,
} from "./dto.js";
import type {
  AddOrganisationMemberInput,
  CreateOrganisationInput,
  OrganisationDirectoryQuery,
  PaginationInput,
  UpdateOrganisationInput,
  UpdateOrganisationMemberInput,
} from "./schemas.js";

async function getMembership(userId: string, organisationId: string) {
  return prisma.organisationMember.findUnique({
    where: { organisationId_userId: { organisationId, userId } },
  });
}

export async function createOrganisation(
  userId: string,
  input: CreateOrganisationInput,
): Promise<OrganisationWithRoleDto> {
  const organisation = await prisma.$transaction(async (tx) => {
    const created = await tx.organisation.create({
      data: {
        name: input.name,
        description: input.description,
        website: input.website,
        industry: input.industry,
      },
    });
    const membership = await tx.organisationMember.create({
      data: { organisationId: created.id, userId, role: "OWNER" },
    });
    await recordAudit(tx, {
      actorUserId: userId,
      action: "ORGANISATION_CREATED",
      entityType: "Organisation",
      entityId: created.id,
    });
    await recordAudit(tx, {
      actorUserId: userId,
      action: "ORGANISATION_MEMBER_ADDED",
      entityType: "OrganisationMember",
      entityId: membership.id,
      metadata: { organisationId: created.id, userId, role: "OWNER" },
    });
    return created;
  });
  return toOrganisationWithRoleDto(organisation, "OWNER");
}

export async function listOrganisations(
  userId: string,
  pagination: PaginationInput,
): Promise<{ items: OrganisationWithRoleDto[]; pagination: PaginationDto }> {
  const where = { userId };
  const [memberships, total] = await Promise.all([
    prisma.organisationMember.findMany({
      where,
      include: { organisation: true },
      orderBy: { createdAt: "desc" },
      skip: (pagination.page - 1) * pagination.limit,
      take: pagination.limit,
    }),
    prisma.organisationMember.count({ where }),
  ]);

  return {
    items: memberships.map((membership) =>
      toOrganisationWithRoleDto(membership.organisation, membership.role),
    ),
    pagination: toPagination(pagination.page, pagination.limit, total),
  };
}

export async function searchOrganisationDirectory(
  query: OrganisationDirectoryQuery,
): Promise<{ items: ReturnType<typeof toOrganisationDto>[]; pagination: PaginationDto }> {
  const where = {
    AND: [
      ...(query.q
        ? [
            {
              OR: [
                { name: { contains: query.q, mode: "insensitive" as const } },
                { description: { contains: query.q, mode: "insensitive" as const } },
                { industry: { contains: query.q, mode: "insensitive" as const } },
              ],
            },
          ]
        : []),
      ...(query.industry
        ? [{ industry: { equals: query.industry, mode: "insensitive" as const } }]
        : []),
    ],
  };
  const [items, total] = await Promise.all([
    prisma.organisation.findMany({
      where,
      orderBy: { name: "asc" },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    }),
    prisma.organisation.count({ where }),
  ]);
  return {
    items: items.map(toOrganisationDto),
    pagination: toPagination(query.page, query.limit, total),
  };
}

export async function getOrganisation(
  userId: string,
  organisationId: string,
): Promise<OrganisationWithRoleDto> {
  const membership = await prisma.organisationMember.findUnique({
    where: { organisationId_userId: { organisationId, userId } },
    include: { organisation: true },
  });
  if (!membership) throw new NotFoundError("Organisation not found");
  return toOrganisationWithRoleDto(membership.organisation, membership.role);
}

export async function updateOrganisation(
  userId: string,
  organisationId: string,
  input: UpdateOrganisationInput,
): Promise<OrganisationWithRoleDto> {
  const membership = await getMembership(userId, organisationId);
  if (!membership) throw new NotFoundError("Organisation not found");
  if (membership.role === "MEMBER") {
    throw new ForbiddenError("Only organisation owners and admins can update the organisation");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.organisation.update({
      where: { id: organisationId },
      data: {
        name: input.name,
        description: input.description,
        website: input.website,
        industry: input.industry,
      },
    });
    await recordAudit(tx, {
      actorUserId: userId,
      action: "ORGANISATION_UPDATED",
      entityType: "Organisation",
      entityId: organisationId,
      metadata: { fields: Object.keys(input) },
    });
    return result;
  });
  return toOrganisationWithRoleDto(updated, membership.role);
}

export async function listOrganisationMembers(
  userId: string,
  organisationId: string,
  pagination: PaginationInput,
): Promise<{ items: OrganisationMemberDto[]; pagination: PaginationDto }> {
  const membership = await getMembership(userId, organisationId);
  if (!membership) throw new NotFoundError("Organisation not found");

  const where = { organisationId };
  const [members, total] = await Promise.all([
    prisma.organisationMember.findMany({
      where,
      include: { user: true },
      orderBy: { createdAt: "asc" },
      skip: (pagination.page - 1) * pagination.limit,
      take: pagination.limit,
    }),
    prisma.organisationMember.count({ where }),
  ]);

  return {
    items: members.map(toOrganisationMemberDto),
    pagination: toPagination(pagination.page, pagination.limit, total),
  };
}

export async function addOrganisationMember(
  actorUserId: string,
  organisationId: string,
  input: AddOrganisationMemberInput,
): Promise<OrganisationMemberDto> {
  const actorMembership = await getMembership(actorUserId, organisationId);
  if (!actorMembership) throw new NotFoundError("Organisation not found");
  if (actorMembership.role === "MEMBER") {
    throw new ForbiddenError("Only organisation owners and admins can manage members");
  }

  const user = await prisma.user.findUnique({ where: { email: input.email } });
  if (!user) throw new NotFoundError("User not found");

  const existing = await getMembership(user.id, organisationId);
  if (existing) {
    throw new ConflictError("User is already a member of this organisation", "ALREADY_MEMBER");
  }

  const created = await prisma.$transaction(async (tx) => {
    const member = await tx.organisationMember.create({
      data: { organisationId, userId: user.id, role: input.role },
      include: { user: true },
    });
    await recordAudit(tx, {
      actorUserId,
      action: "ORGANISATION_MEMBER_ADDED",
      entityType: "OrganisationMember",
      entityId: member.id,
      metadata: { organisationId, userId: user.id, role: input.role },
    });
    return member;
  });
  return toOrganisationMemberDto(created);
}

export async function updateOrganisationMemberRole(
  actorUserId: string,
  organisationId: string,
  targetUserId: string,
  input: UpdateOrganisationMemberInput,
): Promise<OrganisationMemberDto> {
  const actorMembership = await getMembership(actorUserId, organisationId);
  if (!actorMembership) throw new NotFoundError("Organisation not found");
  if (actorMembership.role === "MEMBER") {
    throw new ForbiddenError("Only organisation owners and admins can manage members");
  }
  if (actorMembership.role === "ADMIN" && input.role === "ADMIN" && actorUserId !== targetUserId) {
    // Admins may not promote others to admin; owners can.
    throw new ForbiddenError("Only organisation owners can promote members to admin");
  }

  const targetMembership = await getMembership(targetUserId, organisationId);
  if (!targetMembership) throw new NotFoundError("Member not found");
  if (targetMembership.role === "OWNER") {
    throw new ForbiddenError("Organisation owner role cannot be changed here");
  }
  if (actorMembership.role === "ADMIN" && targetMembership.role === "ADMIN" && actorUserId !== targetUserId) {
    throw new ForbiddenError("Only organisation owners can change another admin's role");
  }

  const updated = await prisma.$transaction(async (tx) => {
    const member = await tx.organisationMember.update({
      where: { id: targetMembership.id },
      data: { role: input.role },
      include: { user: true },
    });
    await recordAudit(tx, {
      actorUserId,
      action: "ORGANISATION_MEMBER_ROLE_UPDATED",
      entityType: "OrganisationMember",
      entityId: member.id,
      metadata: { organisationId, userId: targetUserId, from: targetMembership.role, to: input.role },
    });
    return member;
  });
  return toOrganisationMemberDto(updated);
}

export async function removeOrganisationMember(
  actorUserId: string,
  organisationId: string,
  targetUserId: string,
): Promise<void> {
  const actorMembership = await getMembership(actorUserId, organisationId);
  if (!actorMembership) throw new NotFoundError("Organisation not found");
  if (actorMembership.role === "MEMBER" && actorUserId !== targetUserId) {
    throw new ForbiddenError("Only organisation owners and admins can remove members");
  }
  if (actorMembership.role === "ADMIN" && actorUserId !== targetUserId) {
    const target = await getMembership(targetUserId, organisationId);
    if (!target) throw new NotFoundError("Member not found");
    if (target.role === "ADMIN" || target.role === "OWNER") {
      throw new ForbiddenError("Admins cannot remove owners or other admins");
    }
  }

  const targetMembership = await getMembership(targetUserId, organisationId);
  if (!targetMembership) throw new NotFoundError("Member not found");
  if (targetMembership.role === "OWNER") {
    throw new ForbiddenError("Organisation owner cannot be removed");
  }

  await prisma.$transaction(async (tx) => {
    await tx.organisationMember.delete({ where: { id: targetMembership.id } });
    await recordAudit(tx, {
      actorUserId,
      action: "ORGANISATION_MEMBER_REMOVED",
      entityType: "OrganisationMember",
      entityId: targetMembership.id,
      metadata: { organisationId, userId: targetUserId, role: targetMembership.role },
    });
  });
}

export { toOrganisationDto };

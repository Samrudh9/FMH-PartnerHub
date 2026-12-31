import type { OrgRole } from "../../generated/prisma/enums.js";
import type { Organisation as OrganisationModel, OrganisationMember, User } from "../../generated/prisma/client.js";

export type OrganisationDto = {
  id: string;
  name: string;
  description: string | null;
  website: string | null;
  industry: string | null;
  createdAt: string;
  updatedAt: string;
};

export type OrganisationWithRoleDto = OrganisationDto & { role: OrgRole };

export type OrganisationMemberDto = {
  id: string;
  userId: string;
  name: string;
  email: string;
  role: OrgRole;
  joinedAt: string;
};

export function toOrganisationDto(org: OrganisationModel): OrganisationDto {
  return {
    id: org.id,
    name: org.name,
    description: org.description,
    website: org.website,
    industry: org.industry,
    createdAt: org.createdAt.toISOString(),
    updatedAt: org.updatedAt.toISOString(),
  };
}

export function toOrganisationWithRoleDto(
  org: OrganisationModel,
  role: OrgRole,
): OrganisationWithRoleDto {
  return { ...toOrganisationDto(org), role };
}

export function toOrganisationMemberDto(
  member: OrganisationMember & { user: User },
): OrganisationMemberDto {
  return {
    id: member.id,
    userId: member.userId,
    name: member.user.name,
    email: member.user.email,
    role: member.role,
    joinedAt: member.createdAt.toISOString(),
  };
}

export type PaginationDto = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export function toPagination(page: number, limit: number, total: number): PaginationDto {
  return { page, limit, total, totalPages: Math.ceil(total / limit) };
}

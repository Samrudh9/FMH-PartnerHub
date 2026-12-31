import type {
  Partnership,
  PartnershipStageHistory,
} from "../../generated/prisma/client.js";

export type PartnershipDto = {
  id: string;
  title: string;
  description: string | null;
  stage: string;
  ownerOrganisationId: string;
  partnerOrganisationId: string | null;
  createdByUserId: string;
  ownerUserId: string;
  createdAt: string;
  updatedAt: string;
};

export type StageHistoryDto = {
  id: string;
  fromStage: string | null;
  toStage: string;
  note: string | null;
  changedByUserId: string;
  createdAt: string;
};

export function toPartnershipDto(partnership: Partnership): PartnershipDto {
  return {
    id: partnership.id,
    title: partnership.title,
    description: partnership.description,
    stage: partnership.stage,
    ownerOrganisationId: partnership.ownerOrganisationId,
    partnerOrganisationId: partnership.partnerOrganisationId,
    createdByUserId: partnership.createdByUserId,
    ownerUserId: partnership.ownerUserId,
    createdAt: partnership.createdAt.toISOString(),
    updatedAt: partnership.updatedAt.toISOString(),
  };
}

export function toStageHistoryDto(history: PartnershipStageHistory): StageHistoryDto {
  return {
    id: history.id,
    fromStage: history.fromStage,
    toStage: history.toStage,
    note: history.note,
    changedByUserId: history.changedByUserId,
    createdAt: history.createdAt.toISOString(),
  };
}

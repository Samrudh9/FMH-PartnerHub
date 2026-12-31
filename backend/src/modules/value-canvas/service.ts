import type { Prisma, MutualValueCanvas } from "../../generated/prisma/client.js";
import { prisma } from "../../lib/prisma.js";
import { ConflictError, NotFoundError } from "../../lib/errors.js";
import { assertPartnershipAccess, recordAudit } from "../../lib/access.js";
import type { CreateCanvasInput, UpdateCanvasInput } from "./schemas.js";

export type CanvasDto = {
  id: string;
  partnershipId: string;
  title: string;
  summary: string | null;
  status: string;
  contributions: unknown;
  objectives: unknown;
  resources: unknown;
  risks: unknown;
  dependencies: unknown;
  successCriteria: unknown;
  createdByUserId: string;
  updatedByUserId: string | null;
  createdAt: string;
  updatedAt: string;
};

function toDto(canvas: MutualValueCanvas): CanvasDto {
  return {
    id: canvas.id,
    partnershipId: canvas.partnershipId,
    title: canvas.title,
    summary: canvas.summary,
    status: canvas.status,
    contributions: canvas.contributions,
    objectives: canvas.objectives,
    resources: canvas.resources,
    risks: canvas.risks,
    dependencies: canvas.dependencies,
    successCriteria: canvas.successCriteria,
    createdByUserId: canvas.createdByUserId,
    updatedByUserId: canvas.updatedByUserId,
    createdAt: canvas.createdAt.toISOString(),
    updatedAt: canvas.updatedAt.toISOString(),
  };
}

function json(value: unknown): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}

export async function createCanvas(
  userId: string,
  partnershipId: string,
  input: CreateCanvasInput,
): Promise<CanvasDto> {
  await assertPartnershipAccess(userId, partnershipId);
  const existing = await prisma.mutualValueCanvas.findUnique({ where: { partnershipId } });
  if (existing) {
    throw new ConflictError("A value canvas already exists for this partnership", "CANVAS_EXISTS");
  }

  const canvas = await prisma.$transaction(async (tx) => {
    const created = await tx.mutualValueCanvas.create({
      data: {
        partnershipId,
        title: input.title,
        summary: input.summary,
        status: input.status ?? "DRAFT",
        contributions: json(input.contributions ?? []),
        objectives: json(input.objectives ?? []),
        resources: json(input.resources ?? []),
        risks: json(input.risks ?? []),
        dependencies: json(input.dependencies ?? []),
        successCriteria: json(input.successCriteria ?? []),
        createdByUserId: userId,
      },
    });
    await recordAudit(tx, {
      actorUserId: userId,
      action: "VALUE_CANVAS_CREATED",
      entityType: "MutualValueCanvas",
      entityId: created.id,
      metadata: { partnershipId },
    });
    return created;
  });
  return toDto(canvas);
}

export async function getCanvasByPartnership(
  userId: string,
  partnershipId: string,
): Promise<CanvasDto> {
  await assertPartnershipAccess(userId, partnershipId);
  const canvas = await prisma.mutualValueCanvas.findUnique({ where: { partnershipId } });
  if (!canvas) throw new NotFoundError("Value canvas not found");
  return toDto(canvas);
}

export async function updateCanvas(
  userId: string,
  canvasId: string,
  input: UpdateCanvasInput,
): Promise<CanvasDto> {
  const canvas = await prisma.mutualValueCanvas.findUnique({ where: { id: canvasId } });
  if (!canvas) throw new NotFoundError("Value canvas not found");
  await assertPartnershipAccess(userId, canvas.partnershipId);

  const data: Prisma.MutualValueCanvasUpdateInput = {
    updatedBy: { connect: { id: userId } },
    title: input.title,
    summary: input.summary,
    status: input.status,
  };
  if (input.contributions !== undefined) data.contributions = json(input.contributions);
  if (input.objectives !== undefined) data.objectives = json(input.objectives);
  if (input.resources !== undefined) data.resources = json(input.resources);
  if (input.risks !== undefined) data.risks = json(input.risks);
  if (input.dependencies !== undefined) data.dependencies = json(input.dependencies);
  if (input.successCriteria !== undefined) data.successCriteria = json(input.successCriteria);

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.mutualValueCanvas.update({ where: { id: canvasId }, data });
    await recordAudit(tx, {
      actorUserId: userId,
      action: "VALUE_CANVAS_UPDATED",
      entityType: "MutualValueCanvas",
      entityId: canvasId,
      metadata: { fields: Object.keys(input) },
    });
    return result;
  });
  return toDto(updated);
}

import type { WorkspaceDecision, WorkspaceDocument } from "../../generated/prisma/client.js";
import { prisma } from "../../lib/prisma.js";
import { ConflictError, NotFoundError } from "../../lib/errors.js";
import {
  assertWorkspaceAccess,
  assertWorkspaceEditor,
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
  CreateDecisionInput,
  CreateDocumentInput,
  UpdateDecisionInput,
  UpdateDocumentInput,
} from "./schemas.js";

export type DocumentDto = {
  id: string;
  workspaceId: string;
  title: string;
  url: string;
  description: string | null;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
};

export type DecisionDto = {
  id: string;
  workspaceId: string;
  title: string;
  description: string | null;
  status: string;
  createdByUserId: string;
  decidedByUserId: string | null;
  decidedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

function toDocumentDto(document: WorkspaceDocument): DocumentDto {
  return {
    id: document.id,
    workspaceId: document.workspaceId,
    title: document.title,
    url: document.url,
    description: document.description,
    createdByUserId: document.createdByUserId,
    createdAt: document.createdAt.toISOString(),
    updatedAt: document.updatedAt.toISOString(),
  };
}

function toDecisionDto(decision: WorkspaceDecision): DecisionDto {
  return {
    id: decision.id,
    workspaceId: decision.workspaceId,
    title: decision.title,
    description: decision.description,
    status: decision.status,
    createdByUserId: decision.createdByUserId,
    decidedByUserId: decision.decidedByUserId,
    decidedAt: decision.decidedAt ? decision.decidedAt.toISOString() : null,
    createdAt: decision.createdAt.toISOString(),
    updatedAt: decision.updatedAt.toISOString(),
  };
}

async function assertActiveWorkspaceEditor(userId: string, workspaceId: string) {
  const membership = await assertWorkspaceEditor(userId, workspaceId);
  if (membership.workspace.status !== "ACTIVE") {
    throw new ConflictError("Workspace is archived and read-only", "WORKSPACE_ARCHIVED");
  }
  return membership;
}

export async function listDocuments(
  userId: string,
  workspaceId: string,
  pagination: PaginationInput,
): Promise<{ items: DocumentDto[]; pagination: PaginationDto }> {
  await assertWorkspaceAccess(userId, workspaceId);
  const where = { workspaceId };
  const [items, total] = await Promise.all([
    prisma.workspaceDocument.findMany({
      where,
      orderBy: { createdAt: "desc" },
      ...paginationArgs(pagination),
    }),
    prisma.workspaceDocument.count({ where }),
  ]);
  return {
    items: items.map(toDocumentDto),
    pagination: toPagination(pagination.page, pagination.limit, total),
  };
}

export async function createDocument(
  userId: string,
  workspaceId: string,
  input: CreateDocumentInput,
): Promise<DocumentDto> {
  await assertActiveWorkspaceEditor(userId, workspaceId);
  const document = await prisma.$transaction(async (tx) => {
    const created = await tx.workspaceDocument.create({
      data: {
        workspaceId,
        title: input.title,
        url: input.url,
        description: input.description,
        createdByUserId: userId,
      },
    });
    await recordWorkspaceActivity(tx, {
      workspaceId,
      actorUserId: userId,
      action: "DOCUMENT_CREATED",
      entityType: "WorkspaceDocument",
      entityId: created.id,
      metadata: { title: created.title },
    });
    await recordAudit(tx, {
      actorUserId: userId,
      action: "WORKSPACE_DOCUMENT_CREATED",
      entityType: "WorkspaceDocument",
      entityId: created.id,
      metadata: { workspaceId },
    });
    return created;
  });
  return toDocumentDto(document);
}

export async function updateDocument(
  userId: string,
  documentId: string,
  input: UpdateDocumentInput,
): Promise<DocumentDto> {
  const document = await prisma.workspaceDocument.findUnique({ where: { id: documentId } });
  if (!document) throw new NotFoundError("Document not found");
  await assertActiveWorkspaceEditor(userId, document.workspaceId);
  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.workspaceDocument.update({
      where: { id: documentId },
      data: { title: input.title, url: input.url, description: input.description },
    });
    await recordWorkspaceActivity(tx, {
      workspaceId: document.workspaceId,
      actorUserId: userId,
      action: "DOCUMENT_UPDATED",
      entityType: "WorkspaceDocument",
      entityId: documentId,
      metadata: { fields: Object.keys(input) },
    });
    await recordAudit(tx, {
      actorUserId: userId,
      action: "WORKSPACE_DOCUMENT_UPDATED",
      entityType: "WorkspaceDocument",
      entityId: documentId,
      metadata: { workspaceId: document.workspaceId },
    });
    return result;
  });
  return toDocumentDto(updated);
}

export async function deleteDocument(userId: string, documentId: string): Promise<void> {
  const document = await prisma.workspaceDocument.findUnique({ where: { id: documentId } });
  if (!document) throw new NotFoundError("Document not found");
  await assertActiveWorkspaceEditor(userId, document.workspaceId);
  await prisma.$transaction(async (tx) => {
    await tx.workspaceDocument.delete({ where: { id: documentId } });
    await recordWorkspaceActivity(tx, {
      workspaceId: document.workspaceId,
      actorUserId: userId,
      action: "DOCUMENT_DELETED",
      entityType: "WorkspaceDocument",
      entityId: documentId,
      metadata: { title: document.title },
    });
    await recordAudit(tx, {
      actorUserId: userId,
      action: "WORKSPACE_DOCUMENT_DELETED",
      entityType: "WorkspaceDocument",
      entityId: documentId,
      metadata: { workspaceId: document.workspaceId },
    });
  });
}

export async function listDecisions(
  userId: string,
  workspaceId: string,
  pagination: PaginationInput,
): Promise<{ items: DecisionDto[]; pagination: PaginationDto }> {
  await assertWorkspaceAccess(userId, workspaceId);
  const where = { workspaceId };
  const [items, total] = await Promise.all([
    prisma.workspaceDecision.findMany({
      where,
      orderBy: { createdAt: "desc" },
      ...paginationArgs(pagination),
    }),
    prisma.workspaceDecision.count({ where }),
  ]);
  return {
    items: items.map(toDecisionDto),
    pagination: toPagination(pagination.page, pagination.limit, total),
  };
}

export async function createDecision(
  userId: string,
  workspaceId: string,
  input: CreateDecisionInput,
): Promise<DecisionDto> {
  await assertActiveWorkspaceEditor(userId, workspaceId);
  const decision = await prisma.$transaction(async (tx) => {
    const created = await tx.workspaceDecision.create({
      data: {
        workspaceId,
        title: input.title,
        description: input.description,
        createdByUserId: userId,
      },
    });
    await recordWorkspaceActivity(tx, {
      workspaceId,
      actorUserId: userId,
      action: "DECISION_CREATED",
      entityType: "WorkspaceDecision",
      entityId: created.id,
      metadata: { title: created.title },
    });
    await recordAudit(tx, {
      actorUserId: userId,
      action: "WORKSPACE_DECISION_CREATED",
      entityType: "WorkspaceDecision",
      entityId: created.id,
      metadata: { workspaceId },
    });
    return created;
  });
  return toDecisionDto(decision);
}

export async function updateDecision(
  userId: string,
  decisionId: string,
  input: UpdateDecisionInput,
): Promise<DecisionDto> {
  const decision = await prisma.workspaceDecision.findUnique({ where: { id: decisionId } });
  if (!decision) throw new NotFoundError("Decision not found");
  await assertActiveWorkspaceEditor(userId, decision.workspaceId);
  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.workspaceDecision.update({
      where: { id: decisionId },
      data: {
        title: input.title,
        description: input.description,
        status: input.status,
        decidedByUserId:
          input.status === undefined
            ? undefined
            : input.status === "PROPOSED"
              ? null
              : userId,
        decidedAt:
          input.status === undefined
            ? undefined
            : input.status === "PROPOSED"
              ? null
              : (decision.decidedAt ?? new Date()),
      },
    });
    await recordWorkspaceActivity(tx, {
      workspaceId: decision.workspaceId,
      actorUserId: userId,
      action: "DECISION_UPDATED",
      entityType: "WorkspaceDecision",
      entityId: decisionId,
      metadata: { fields: Object.keys(input), status: result.status },
    });
    await recordAudit(tx, {
      actorUserId: userId,
      action: "WORKSPACE_DECISION_UPDATED",
      entityType: "WorkspaceDecision",
      entityId: decisionId,
      metadata: { workspaceId: decision.workspaceId },
    });
    return result;
  });
  return toDecisionDto(updated);
}

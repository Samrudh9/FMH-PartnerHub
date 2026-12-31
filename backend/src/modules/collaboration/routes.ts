import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { parseInput } from "../../lib/validate.js";
import { paginationSchema, uuidSchema } from "../../lib/pagination.js";
import { sendSuccess } from "../../lib/response.js";
import {
  createDecisionSchema,
  createDocumentSchema,
  updateDecisionSchema,
  updateDocumentSchema,
} from "./schemas.js";
import {
  createDecision,
  createDocument,
  deleteDocument,
  listDecisions,
  listDocuments,
  updateDecision,
  updateDocument,
} from "./service.js";

export const collaborationRouter = Router();

collaborationRouter.get("/workspaces/:workspaceId/documents", requireAuth, async (req, res) => {
  const workspaceId = parseInput(uuidSchema, req.params.workspaceId);
  const pagination = parseInput(paginationSchema, req.query);
  const result = await listDocuments(req.auth!.userId, workspaceId, pagination);
  sendSuccess(res, 200, "Documents retrieved", result);
});

collaborationRouter.post("/workspaces/:workspaceId/documents", requireAuth, async (req, res) => {
  const workspaceId = parseInput(uuidSchema, req.params.workspaceId);
  const input = parseInput(createDocumentSchema, req.body);
  const document = await createDocument(req.auth!.userId, workspaceId, input);
  sendSuccess(res, 201, "Document created", document);
});

collaborationRouter.patch("/documents/:documentId", requireAuth, async (req, res) => {
  const documentId = parseInput(uuidSchema, req.params.documentId);
  const input = parseInput(updateDocumentSchema, req.body);
  const document = await updateDocument(req.auth!.userId, documentId, input);
  sendSuccess(res, 200, "Document updated", document);
});

collaborationRouter.delete("/documents/:documentId", requireAuth, async (req, res) => {
  const documentId = parseInput(uuidSchema, req.params.documentId);
  await deleteDocument(req.auth!.userId, documentId);
  res.status(204).send();
});

collaborationRouter.get("/workspaces/:workspaceId/decisions", requireAuth, async (req, res) => {
  const workspaceId = parseInput(uuidSchema, req.params.workspaceId);
  const pagination = parseInput(paginationSchema, req.query);
  const result = await listDecisions(req.auth!.userId, workspaceId, pagination);
  sendSuccess(res, 200, "Decisions retrieved", result);
});

collaborationRouter.post("/workspaces/:workspaceId/decisions", requireAuth, async (req, res) => {
  const workspaceId = parseInput(uuidSchema, req.params.workspaceId);
  const input = parseInput(createDecisionSchema, req.body);
  const decision = await createDecision(req.auth!.userId, workspaceId, input);
  sendSuccess(res, 201, "Decision created", decision);
});

collaborationRouter.patch("/decisions/:decisionId", requireAuth, async (req, res) => {
  const decisionId = parseInput(uuidSchema, req.params.decisionId);
  const input = parseInput(updateDecisionSchema, req.body);
  const decision = await updateDecision(req.auth!.userId, decisionId, input);
  sendSuccess(res, 200, "Decision updated", decision);
});

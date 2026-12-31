import { Router } from "express";
import { requireAuth } from "../../middleware/auth.js";
import { parseInput } from "../../lib/validate.js";
import { sendSuccess } from "../../lib/response.js";
import {
  addOrganisationMemberSchema,
  createOrganisationSchema,
  organisationDirectoryQuerySchema,
  organisationIdSchema,
  paginationSchema,
  updateOrganisationMemberSchema,
  updateOrganisationSchema,
} from "./schemas.js";
import {
  addOrganisationMember,
  createOrganisation,
  getOrganisation,
  listOrganisationMembers,
  listOrganisations,
  removeOrganisationMember,
  searchOrganisationDirectory,
  updateOrganisation,
  updateOrganisationMemberRole,
} from "./service.js";

export const organisationsRouter = Router();

organisationsRouter.use(requireAuth);

organisationsRouter.post("/", async (req, res) => {
  const input = parseInput(createOrganisationSchema, req.body);
  const organisation = await createOrganisation(req.auth!.userId, input);
  sendSuccess(res, 201, "Organisation created", organisation);
});

organisationsRouter.get("/", async (req, res) => {
  const pagination = parseInput(paginationSchema, req.query);
  const result = await listOrganisations(req.auth!.userId, pagination);
  sendSuccess(res, 200, "Organisations retrieved", result);
});

organisationsRouter.get("/directory", async (req, res) => {
  const query = parseInput(organisationDirectoryQuerySchema, req.query);
  const result = await searchOrganisationDirectory(query);
  sendSuccess(res, 200, "Organisation directory retrieved", result);
});

organisationsRouter.get("/:organisationId", async (req, res) => {
  const organisationId = parseInput(organisationIdSchema, req.params.organisationId);
  const organisation = await getOrganisation(req.auth!.userId, organisationId);
  sendSuccess(res, 200, "Organisation retrieved", organisation);
});

organisationsRouter.patch("/:organisationId", async (req, res) => {
  const organisationId = parseInput(organisationIdSchema, req.params.organisationId);
  const input = parseInput(updateOrganisationSchema, req.body);
  const organisation = await updateOrganisation(req.auth!.userId, organisationId, input);
  sendSuccess(res, 200, "Organisation updated", organisation);
});

organisationsRouter.get("/:organisationId/members", async (req, res) => {
  const organisationId = parseInput(organisationIdSchema, req.params.organisationId);
  const pagination = parseInput(paginationSchema, req.query);
  const result = await listOrganisationMembers(req.auth!.userId, organisationId, pagination);
  sendSuccess(res, 200, "Organisation members retrieved", result);
});

organisationsRouter.post("/:organisationId/members", async (req, res) => {
  const organisationId = parseInput(organisationIdSchema, req.params.organisationId);
  const input = parseInput(addOrganisationMemberSchema, req.body);
  const member = await addOrganisationMember(req.auth!.userId, organisationId, input);
  sendSuccess(res, 201, "Organisation member added", member);
});

organisationsRouter.patch("/:organisationId/members/:userId", async (req, res) => {
  const organisationId = parseInput(organisationIdSchema, req.params.organisationId);
  const userId = parseInput(organisationIdSchema, req.params.userId);
  const input = parseInput(updateOrganisationMemberSchema, req.body);
  const member = await updateOrganisationMemberRole(req.auth!.userId, organisationId, userId, input);
  sendSuccess(res, 200, "Organisation member updated", member);
});

organisationsRouter.delete("/:organisationId/members/:userId", async (req, res) => {
  const organisationId = parseInput(organisationIdSchema, req.params.organisationId);
  const userId = parseInput(organisationIdSchema, req.params.userId);
  await removeOrganisationMember(req.auth!.userId, organisationId, userId);
  res.status(204).send();
});

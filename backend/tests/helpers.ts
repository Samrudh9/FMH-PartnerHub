import request from "supertest";
import type { Response } from "supertest";
import type { Express } from "express";
import { prisma } from "../src/lib/prisma.js";

export const defaultPassword = "Correct horse battery staple";

export async function resetDatabase(): Promise<void> {
  await prisma.auditLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.workspaceActivity.deleteMany();
  await prisma.task.deleteMany();
  await prisma.milestone.deleteMany();
  await prisma.workspaceDecision.deleteMany();
  await prisma.workspaceDocument.deleteMany();
  await prisma.workspaceInvitation.deleteMany();
  await prisma.workspaceMember.deleteMany();
  await prisma.workspace.deleteMany();
  await prisma.mutualValueCanvas.deleteMany();
  await prisma.partnershipStageHistory.deleteMany();
  await prisma.followUp.deleteMany();
  await prisma.outreachActivity.deleteMany();
  await prisma.partnership.deleteMany();
  await prisma.organisationMember.deleteMany();
  await prisma.organisation.deleteMany();
  await prisma.refreshSession.deleteMany();
  await prisma.user.deleteMany();
}

export async function createOrganisation(
  app: Express,
  accessToken: string,
  name = "Acme Partners",
) {
  const res = await request(app)
    .post("/api/v1/organisations")
    .set(bearer(accessToken))
    .send({ name });
  if (res.status !== 201) {
    throw new Error(`Create org failed with ${res.status}: ${JSON.stringify(res.body)}`);
  }
  return res.body.data as { id: string; name: string; role: string };
}

export async function createWorkspaceForPartnership(
  app: Express,
  accessToken: string,
  partnershipId: string,
  name = "Joint Workspace",
) {
  const res = await request(app)
    .post(`/api/v1/partnerships/${partnershipId}/workspace`)
    .set(bearer(accessToken))
    .send({ name });
  if (res.status !== 201) {
    throw new Error(`Create workspace failed with ${res.status}: ${JSON.stringify(res.body)}`);
  }
  return res.body.data as { id: string; name: string; role: string };
}

export async function setupPartnership(
  app: Express,
  options: { withPartner?: boolean } = {},
) {
  const owner = await registerUser(app, { email: `owner-${crypto.randomUUID()}@example.com` });
  const partner = await registerUser(app, { email: `partner-${crypto.randomUUID()}@example.com` });
  const ownerToken = (await loginUser(app, owner.email, owner.password)).accessToken;
  const partnerToken = (await loginUser(app, partner.email, partner.password)).accessToken;
  const ownerOrg = await createOrganisation(app, ownerToken, "Owner Org");
  const partnerOrg = await createOrganisation(app, partnerToken, "Partner Org");

  if (options.withPartner === false) {
    const res = await request(app)
      .post("/api/v1/partnerships")
      .set(bearer(ownerToken))
      .send({ title: "Early Opportunity", ownerOrganisationId: ownerOrg.id });
    if (res.status !== 201) {
      throw new Error(`Create partnership failed with ${res.status}: ${JSON.stringify(res.body)}`);
    }
    return {
      owner,
      partner,
      ownerToken,
      partnerToken,
      ownerOrg,
      partnerOrg,
      partnership: res.body.data as { id: string; stage: string },
    };
  }

  const res = await request(app)
    .post("/api/v1/partnerships")
    .set(bearer(ownerToken))
    .send({
      title: "Strategic Alliance",
      ownerOrganisationId: ownerOrg.id,
      partnerOrganisationId: partnerOrg.id,
    });
  if (res.status !== 201) {
    throw new Error(`Create partnership failed with ${res.status}: ${JSON.stringify(res.body)}`);
  }
  return {
    owner,
    partner,
    ownerToken,
    partnerToken,
    ownerOrg,
    partnerOrg,
    partnership: res.body.data as { id: string; stage: string },
  };
}

export async function registerUser(
  app: Express,
  overrides: { email?: string; password?: string; name?: string } = {},
) {
  const email = overrides.email ?? `user-${crypto.randomUUID()}@example.com`;
  const password = overrides.password ?? defaultPassword;
  const name = overrides.name ?? "Test User";
  const res = await request(app).post("/api/v1/auth/register").send({ email, password, name });
  if (res.status !== 201) {
    throw new Error(`Register failed with ${res.status}: ${JSON.stringify(res.body)}`);
  }
  return { email, password, name, user: res.body.data as { id: string; email: string; name: string } };
}

export async function loginUser(app: Express, email: string, password: string) {
  const res = await request(app).post("/api/v1/auth/login").send({ email, password });
  if (res.status !== 200) {
    throw new Error(`Login failed with ${res.status}: ${JSON.stringify(res.body)}`);
  }
  return {
    accessToken: res.body.data.accessToken as string,
    user: res.body.data.user as { id: string; email: string; name: string },
    refreshCookie: getSetCookie(res, "fmh_refresh"),
  };
}

export function getSetCookie(res: Response, name: string): string | undefined {
  const headers = res.headers["set-cookie"];
  const raw = Array.isArray(headers) ? headers : headers ? [headers] : [];
  for (const entry of raw) {
    const [pair] = entry.split(";");
    if (pair?.startsWith(`${name}=`)) {
      return pair;
    }
  }
  return undefined;
}

export function bearer(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

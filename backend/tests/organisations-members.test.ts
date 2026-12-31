import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";
import { bearer, loginUser, registerUser, resetDatabase } from "./helpers.js";

const app = createApp();

async function setup() {
  const owner = await registerUser(app, { email: "owner@example.com" });
  const member = await registerUser(app, { email: "member@example.com" });
  const admin = await registerUser(app, { email: "admin@example.com" });
  const ownerToken = (await loginUser(app, owner.email, owner.password)).accessToken;
  const memberToken = (await loginUser(app, member.email, member.password)).accessToken;
  const adminToken = (await loginUser(app, admin.email, admin.password)).accessToken;
  const orgRes = await request(app)
    .post("/api/v1/organisations")
    .set(bearer(ownerToken))
    .send({ name: "Acme" });
  return {
    owner,
    member,
    admin,
    ownerToken,
    memberToken,
    adminToken,
    org: orgRes.body.data as { id: string },
  };
}

describe("organisation member management", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("allows owners/admins to add existing users and members to read", async () => {
    const { ownerToken, memberToken, member, org } = await setup();

    const added = await request(app)
      .post(`/api/v1/organisations/${org.id}/members`)
      .set(bearer(ownerToken))
      .send({ email: "member@example.com", role: "MEMBER" });
    expect(added.status).toBe(201);
    expect(added.body.data).toMatchObject({
      userId: member.user.id,
      email: "member@example.com",
      role: "MEMBER",
    });
    expect(added.body.data).not.toHaveProperty("passwordHash");

    const memberAdd = await request(app)
      .post(`/api/v1/organisations/${org.id}/members`)
      .set(bearer(memberToken))
      .send({ email: "admin@example.com", role: "MEMBER" });
    expect(memberAdd.status).toBe(403);

    const duplicate = await request(app)
      .post(`/api/v1/organisations/${org.id}/members`)
      .set(bearer(ownerToken))
      .send({ email: "member@example.com", role: "MEMBER" });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.code).toBe("ALREADY_MEMBER");

    const unknown = await request(app)
      .post(`/api/v1/organisations/${org.id}/members`)
      .set(bearer(ownerToken))
      .send({ email: "nobody@example.com", role: "MEMBER" });
    expect(unknown.status).toBe(404);

    const audit = await prisma.auditLog.findMany({
      where: { action: "ORGANISATION_MEMBER_ADDED", entityType: "OrganisationMember" },
      orderBy: { createdAt: "asc" },
    });
    // One entry for the owner created with the organisation, one for the added member.
    expect(audit).toHaveLength(2);
    expect(audit[1]?.metadata).toMatchObject({ userId: member.user.id, role: "MEMBER" });
  });

  it("enforces role change and removal rules", async () => {
    const { ownerToken, memberToken, adminToken, member, admin, owner, org } = await setup();

    await request(app)
      .post(`/api/v1/organisations/${org.id}/members`)
      .set(bearer(ownerToken))
      .send({ email: "member@example.com", role: "MEMBER" });
    await request(app)
      .post(`/api/v1/organisations/${org.id}/members`)
      .set(bearer(ownerToken))
      .send({ email: "admin@example.com", role: "ADMIN" });

    const adminPromote = await request(app)
      .patch(`/api/v1/organisations/${org.id}/members/${member.user.id}`)
      .set(bearer(adminToken))
      .send({ role: "ADMIN" });
    expect(adminPromote.status).toBe(403);

    const ownerPromote = await request(app)
      .patch(`/api/v1/organisations/${org.id}/members/${member.user.id}`)
      .set(bearer(ownerToken))
      .send({ role: "ADMIN" });
    expect(ownerPromote.status).toBe(200);
    expect(ownerPromote.body.data.role).toBe("ADMIN");

    const ownerRoleChange = await request(app)
      .patch(`/api/v1/organisations/${org.id}/members/${owner.user.id}`)
      .set(bearer(ownerToken))
      .send({ role: "MEMBER" });
    expect(ownerRoleChange.status).toBe(403);

    const ownerRemoval = await request(app)
      .delete(`/api/v1/organisations/${org.id}/members/${owner.user.id}`)
      .set(bearer(ownerToken));
    expect(ownerRemoval.status).toBe(403);

    const adminRemoveAdmin = await request(app)
      .delete(`/api/v1/organisations/${org.id}/members/${member.user.id}`)
      .set(bearer(adminToken));
    expect(adminRemoveAdmin.status).toBe(403);

    const ownerRemoveMember = await request(app)
      .delete(`/api/v1/organisations/${org.id}/members/${admin.user.id}`)
      .set(bearer(ownerToken));
    expect(ownerRemoveMember.status).toBe(204);

    const selfLeave = await request(app)
      .delete(`/api/v1/organisations/${org.id}/members/${member.user.id}`)
      .set(bearer(memberToken));
    expect(selfLeave.status).toBe(204);
  });
});

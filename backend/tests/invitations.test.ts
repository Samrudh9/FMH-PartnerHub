import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";
import {
  bearer,
  createWorkspaceForPartnership,
  loginUser,
  registerUser,
  resetDatabase,
  setupPartnership,
} from "./helpers.js";

const app = createApp();

async function setupWorkspace() {
  const base = await setupPartnership(app);
  const workspace = await createWorkspaceForPartnership(
    app,
    base.ownerToken,
    base.partnership.id,
  );
  return { ...base, workspace };
}

async function invite(
  token: string,
  workspaceId: string,
  email: string,
  role = "MEMBER",
) {
  return request(app)
    .post(`/api/v1/workspaces/${workspaceId}/invitations`)
    .set(bearer(token))
    .send({ email, role });
}

describe("workspace invitations", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("creates an invitation with a one-time secret and lists it for recipient and sender", async () => {
    const { owner, ownerToken, partnerToken, partner, workspace } = await setupWorkspace();

    const created = await invite(ownerToken, workspace.id, partner.email, "ADMIN");
    expect(created.status).toBe(201);
    expect(created.body.data.invitation.invitedEmail).toBe(partner.email);
    expect(created.body.data.invitation.status).toBe("PENDING");
    expect(created.body.data.invitation).not.toHaveProperty("tokenHash");
    expect(created.body.data.invitationToken).toBeTypeOf("string");

    const stored = await prisma.workspaceInvitation.findUnique({
      where: { id: created.body.data.invitation.id },
    });
    expect(stored?.tokenHash).toBeDefined();
    expect(stored?.tokenHash).not.toBe(created.body.data.invitationToken);
    expect(stored?.invitedUserId).toBe(partner.user.id);

    const duplicate = await invite(ownerToken, workspace.id, partner.email);
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.code).toBe("INVITATION_EXISTS");

    const ownerEmail = await invite(ownerToken, workspace.id, owner.email);
    expect(ownerEmail.status).toBe(409);
    expect(ownerEmail.body.code).toBe("ALREADY_MEMBER");

    const ownerRole = await invite(ownerToken, workspace.id, "x@example.com", "OWNER");
    expect(ownerRole.status).toBe(422);

    const partnerList = await request(app)
      .get("/api/v1/invitations")
      .set(bearer(partnerToken));
    expect(partnerList.status).toBe(200);
    expect(partnerList.body.data.items).toHaveLength(1);
    expect(partnerList.body.data.items[0]).not.toHaveProperty("tokenHash");

    const notifications = await request(app)
      .get("/api/v1/notifications")
      .set(bearer(partnerToken));
    expect(notifications.body.data.items[0].type).toBe("INVITATION_RECEIVED");
  });

  it("validates recipient, token, expiry, revocation and single-use acceptance atomically", async () => {
    const { owner, ownerToken, partner, partnerToken, workspace } = await setupWorkspace();
    const created = await invite(ownerToken, workspace.id, partner.email);
    const invitationId = created.body.data.invitation.id as string;
    const invitationToken = created.body.data.invitationToken as string;

    const wrongToken = await request(app)
      .post(`/api/v1/invitations/${invitationId}/accept`)
      .set(bearer(partnerToken))
      .send({ token: "wrong-token-value-that-is-long-enough" });
    expect(wrongToken.status).toBe(403);
    expect(wrongToken.body.code).toBe("INVALID_INVITATION_TOKEN");

    const wrongRecipient = await request(app)
      .post(`/api/v1/invitations/${invitationId}/accept`)
      .set(bearer(ownerToken))
      .send({ token: invitationToken });
    expect(wrongRecipient.status).toBe(403);
    expect(wrongRecipient.body.code).toBe("INVITATION_RECIPIENT_MISMATCH");

    const accepted = await request(app)
      .post(`/api/v1/invitations/${invitationId}/accept`)
      .set(bearer(partnerToken))
      .send({ token: invitationToken });
    expect(accepted.status).toBe(200);
    expect(accepted.body.data.invitation.status).toBe("ACCEPTED");
    expect(accepted.body.data.membership).toMatchObject({
      userId: partner.user.id,
      role: "MEMBER",
    });

    const secondAccept = await request(app)
      .post(`/api/v1/invitations/${invitationId}/accept`)
      .set(bearer(partnerToken))
      .send({ token: invitationToken });
    expect(secondAccept.status).toBe(409);
    expect(secondAccept.body.code).toBe("INVITATION_NOT_PENDING");

    const workspaceGet = await request(app)
      .get(`/api/v1/workspaces/${workspace.id}`)
      .set(bearer(partnerToken));
    expect(workspaceGet.status).toBe(200);
    expect(workspaceGet.body.data.role).toBe("MEMBER");

    // Expiry
    const expiredUser = await registerUser(app, { email: "expired@example.com" });
    const expiredToken = (await loginUser(app, expiredUser.email, expiredUser.password)).accessToken;
    const expiredInvite = await invite(ownerToken, workspace.id, expiredUser.email);
    await prisma.workspaceInvitation.update({
      where: { id: expiredInvite.body.data.invitation.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });
    const expiredAccept = await request(app)
      .post(`/api/v1/invitations/${expiredInvite.body.data.invitation.id}/accept`)
      .set(bearer(expiredToken))
      .send({ token: expiredInvite.body.data.invitationToken });
    expect(expiredAccept.status).toBe(409);
    expect(expiredAccept.body.code).toBe("INVITATION_EXPIRED");
    expect(
      (await prisma.workspaceInvitation.findUnique({ where: { id: expiredInvite.body.data.invitation.id } }))
        ?.status,
    ).toBe("EXPIRED");

    // Revocation
    const revokeUser = await registerUser(app, { email: "revoked@example.com" });
    const revokeToken = (await loginUser(app, revokeUser.email, revokeUser.password)).accessToken;
    const revokeInvite = await invite(ownerToken, workspace.id, revokeUser.email);
    const notAdminRevoke = await request(app)
      .post(`/api/v1/invitations/${revokeInvite.body.data.invitation.id}/revoke`)
      .set(bearer(revokeToken));
    expect(notAdminRevoke.status).toBe(404);
    const revoked = await request(app)
      .post(`/api/v1/invitations/${revokeInvite.body.data.invitation.id}/revoke`)
      .set(bearer(ownerToken));
    expect(revoked.status).toBe(200);
    expect(revoked.body.data.status).toBe("REVOKED");
    const acceptRevoked = await request(app)
      .post(`/api/v1/invitations/${revokeInvite.body.data.invitation.id}/accept`)
      .set(bearer(revokeToken))
      .send({ token: revokeInvite.body.data.invitationToken });
    expect(acceptRevoked.status).toBe(409);

    // Reject
    const rejectUser = await registerUser(app, { email: "rejected@example.com" });
    const rejectToken = (await loginUser(app, rejectUser.email, rejectUser.password)).accessToken;
    const rejectInvite = await invite(ownerToken, workspace.id, rejectUser.email);
    const wrongReject = await request(app)
      .post(`/api/v1/invitations/${rejectInvite.body.data.invitation.id}/reject`)
      .set(bearer(partnerToken));
    expect(wrongReject.status).toBe(403);
    const rejected = await request(app)
      .post(`/api/v1/invitations/${rejectInvite.body.data.invitation.id}/reject`)
      .set(bearer(rejectToken));
    expect(rejected.status).toBe(200);
    expect(rejected.body.data.status).toBe("REJECTED");
    expect(owner.user.id).toBeTruthy();
  });

  it("blocks acceptance after workspace archival and handles concurrent acceptance once", async () => {
    const { ownerToken, partnerToken, partner, workspace } = await setupWorkspace();
    const inviteA = await invite(ownerToken, workspace.id, partner.email);
    await request(app)
      .patch(`/api/v1/workspaces/${workspace.id}`)
      .set(bearer(ownerToken))
      .send({ status: "ARCHIVED" });
    const archivedAccept = await request(app)
      .post(`/api/v1/invitations/${inviteA.body.data.invitation.id}/accept`)
      .set(bearer(partnerToken))
      .send({ token: inviteA.body.data.invitationToken });
    expect(archivedAccept.status).toBe(409);
    expect(archivedAccept.body.code).toBe("WORKSPACE_ARCHIVED");

    // Reactivate and verify concurrent acceptance only creates one membership.
    await request(app)
      .patch(`/api/v1/workspaces/${workspace.id}`)
      .set(bearer(ownerToken))
      .send({ status: "ACTIVE" });
    const concurrentUser = await registerUser(app, { email: "race@example.com" });
    const concurrentToken = (await loginUser(app, concurrentUser.email, concurrentUser.password)).accessToken;
    const raceInvite = await invite(ownerToken, workspace.id, concurrentUser.email);
    const body = { token: raceInvite.body.data.invitationToken };
    const results = await Promise.all([
      request(app)
        .post(`/api/v1/invitations/${raceInvite.body.data.invitation.id}/accept`)
        .set(bearer(concurrentToken))
        .send(body),
      request(app)
        .post(`/api/v1/invitations/${raceInvite.body.data.invitation.id}/accept`)
        .set(bearer(concurrentToken))
        .send(body),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(
      await prisma.workspaceMember.count({
        where: { workspaceId: workspace.id, userId: concurrentUser.user.id },
      }),
    ).toBe(1);
  });
});

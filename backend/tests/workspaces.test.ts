import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";
import {
  bearer,
  createWorkspaceForPartnership,
  registerUser,
  loginUser,
  resetDatabase,
  setupPartnership,
} from "./helpers.js";

const app = createApp();

describe("workspaces", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("requires a partner organisation and creates the workspace with the creator as owner", async () => {
    const noPartner = await setupPartnership(app, { withPartner: false });
    const conflict = await request(app)
      .post(`/api/v1/partnerships/${noPartner.partnership.id}/workspace`)
      .set(bearer(noPartner.ownerToken))
      .send({ name: "Too Early" });
    expect(conflict.status).toBe(409);
    expect(conflict.body.code).toBe("PARTNER_REQUIRED");
  });

  it("scopes workspace access to workspace membership, not organisation membership", async () => {
    const { ownerToken, partnerToken, partnership } = await setupPartnership(app);
    const workspace = await createWorkspaceForPartnership(app, ownerToken, partnership.id);

    const ownerGet = await request(app)
      .get(`/api/v1/workspaces/${workspace.id}`)
      .set(bearer(ownerToken));
    expect(ownerGet.status).toBe(200);
    expect(ownerGet.body.data.role).toBe("OWNER");

    // Partner is a member of the partner organisation but not the workspace yet.
    const partnerGet = await request(app)
      .get(`/api/v1/workspaces/${workspace.id}`)
      .set(bearer(partnerToken));
    expect(partnerGet.status).toBe(404);

    const partnerList = await request(app).get("/api/v1/workspaces").set(bearer(partnerToken));
    expect(partnerList.status).toBe(200);
    expect(partnerList.body.data.items).toHaveLength(0);

    const outsider = await registerUser(app, { email: "ws-outsider@example.com" });
    const outsiderToken = (await loginUser(app, outsider.email, outsider.password)).accessToken;
    const outsiderGet = await request(app)
      .get(`/api/v1/workspaces/${workspace.id}`)
      .set(bearer(outsiderToken));
    expect(outsiderGet.status).toBe(404);

    const duplicate = await request(app)
      .post(`/api/v1/partnerships/${partnership.id}/workspace`)
      .set(bearer(ownerToken))
      .send({ name: "Duplicate" });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.code).toBe("WORKSPACE_EXISTS");
  });

  it("enforces workspace roles and records activity", async () => {
    const { ownerToken, owner, partner, partnership } = await setupPartnership(app);
    const workspace = await createWorkspaceForPartnership(app, ownerToken, partnership.id);

    const member = await registerUser(app, { email: "ws-member@example.com" });
    const memberToken = (await loginUser(app, member.email, member.password)).accessToken;
    const viewer = await registerUser(app, { email: "ws-viewer@example.com" });
    const viewerToken = (await loginUser(app, viewer.email, viewer.password)).accessToken;

    await prisma.workspaceMember.createMany({
      data: [
        { workspaceId: workspace.id, userId: member.user.id, role: "MEMBER" },
        { workspaceId: workspace.id, userId: viewer.user.id, role: "VIEWER" },
      ],
    });

    const memberPatch = await request(app)
      .patch(`/api/v1/workspaces/${workspace.id}`)
      .set(bearer(memberToken))
      .send({ name: "Renamed" });
    expect(memberPatch.status).toBe(403);

    const ownerPatch = await request(app)
      .patch(`/api/v1/workspaces/${workspace.id}`)
      .set(bearer(ownerToken))
      .send({ description: "Shared delivery workspace" });
    expect(ownerPatch.status).toBe(200);
    expect(ownerPatch.body.data.description).toBe("Shared delivery workspace");

    const members = await request(app)
      .get(`/api/v1/workspaces/${workspace.id}/members`)
      .set(bearer(viewerToken));
    expect(members.status).toBe(200);
    expect(members.body.data.items).toHaveLength(3);
    expect(members.body.data.items[0]).not.toHaveProperty("passwordHash");

    const activity = await request(app)
      .get(`/api/v1/workspaces/${workspace.id}/activity`)
      .set(bearer(viewerToken));
    expect(activity.status).toBe(200);
    expect(activity.body.data.items.map((item: { action: string }) => item.action)).toContain(
      "WORKSPACE_CREATED",
    );

    const lastOwnerDemote = await request(app)
      .patch(`/api/v1/workspaces/${workspace.id}/members/${owner.user.id}`)
      .set(bearer(ownerToken))
      .send({ role: "ADMIN" });
    expect(lastOwnerDemote.status).toBe(409);
    expect(lastOwnerDemote.body.code).toBe("LAST_OWNER");

    const promoteAdmin = await request(app)
      .patch(`/api/v1/workspaces/${workspace.id}/members/${member.user.id}`)
      .set(bearer(ownerToken))
      .send({ role: "ADMIN" });
    expect(promoteAdmin.status).toBe(200);
    expect(promoteAdmin.body.data.role).toBe("ADMIN");

    const adminRemoveOwner = await request(app)
      .delete(`/api/v1/workspaces/${workspace.id}/members/${owner.user.id}`)
      .set(bearer(memberToken));
    expect(adminRemoveOwner.status).toBe(403);

    const adminRemoveViewer = await request(app)
      .delete(`/api/v1/workspaces/${workspace.id}/members/${viewer.user.id}`)
      .set(bearer(memberToken));
    expect(adminRemoveViewer.status).toBe(204);

    const viewerGet = await request(app)
      .get(`/api/v1/workspaces/${workspace.id}`)
      .set(bearer(viewerToken));
    expect(viewerGet.status).toBe(404);

    const archive = await request(app)
      .patch(`/api/v1/workspaces/${workspace.id}`)
      .set(bearer(ownerToken))
      .send({ status: "ARCHIVED" });
    expect(archive.status).toBe(200);
    expect(archive.body.data.status).toBe("ARCHIVED");

    const archivedEdit = await request(app)
      .patch(`/api/v1/workspaces/${workspace.id}`)
      .set(bearer(ownerToken))
      .send({ name: "No" });
    expect(archivedEdit.status).toBe(409);
    expect(archivedEdit.body.code).toBe("WORKSPACE_ARCHIVED");
  });
});

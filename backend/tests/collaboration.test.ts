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

describe("workspace collaboration", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("manages documents with editor restrictions and SAFE urls", async () => {
    const { ownerToken, partnership } = await setupPartnership(app);
    const workspace = await createWorkspaceForPartnership(app, ownerToken, partnership.id);
    const viewer = await registerUser(app, { email: "doc-viewer@example.com" });
    const viewerToken = (await loginUser(app, viewer.email, viewer.password)).accessToken;
    await prisma.workspaceMember.create({
      data: { workspaceId: workspace.id, userId: viewer.user.id, role: "VIEWER" },
    });

    const created = await request(app)
      .post(`/api/v1/workspaces/${workspace.id}/documents`)
      .set(bearer(ownerToken))
      .send({
        title: "Proposal",
        url: "https://docs.example.com/proposal",
        description: "Shared proposal",
      });
    expect(created.status).toBe(201);

    const unsafeUrl = await request(app)
      .post(`/api/v1/workspaces/${workspace.id}/documents`)
      .set(bearer(ownerToken))
      .send({ title: "Bad", url: "javascript:alert(1)" });
    expect(unsafeUrl.status).toBe(422);

    const viewerList = await request(app)
      .get(`/api/v1/workspaces/${workspace.id}/documents`)
      .set(bearer(viewerToken));
    expect(viewerList.status).toBe(200);
    expect(viewerList.body.data.items).toHaveLength(1);

    const viewerCreate = await request(app)
      .post(`/api/v1/workspaces/${workspace.id}/documents`)
      .set(bearer(viewerToken))
      .send({ title: "Nope", url: "https://example.com" });
    expect(viewerCreate.status).toBe(403);

    const viewerUpdate = await request(app)
      .patch(`/api/v1/documents/${created.body.data.id}`)
      .set(bearer(viewerToken))
      .send({ title: "Nope" });
    expect(viewerUpdate.status).toBe(403);

    const viewerDelete = await request(app)
      .delete(`/api/v1/documents/${created.body.data.id}`)
      .set(bearer(viewerToken));
    expect(viewerDelete.status).toBe(403);

    const updated = await request(app)
      .patch(`/api/v1/documents/${created.body.data.id}`)
      .set(bearer(ownerToken))
      .send({ description: null });
    expect(updated.status).toBe(200);
    expect(updated.body.data.description).toBeNull();

    const deleted = await request(app)
      .delete(`/api/v1/documents/${created.body.data.id}`)
      .set(bearer(ownerToken));
    expect(deleted.status).toBe(204);
  });

  it("records decisions and activity, with read-only viewer access", async () => {
    const { ownerToken, partnership } = await setupPartnership(app);
    const workspace = await createWorkspaceForPartnership(app, ownerToken, partnership.id);
    const viewer = await registerUser(app, { email: "decision-viewer@example.com" });
    const viewerToken = (await loginUser(app, viewer.email, viewer.password)).accessToken;
    await prisma.workspaceMember.create({
      data: { workspaceId: workspace.id, userId: viewer.user.id, role: "VIEWER" },
    });

    const created = await request(app)
      .post(`/api/v1/workspaces/${workspace.id}/decisions`)
      .set(bearer(ownerToken))
      .send({ title: "Pilot scope", description: "Agree initial scope" });
    expect(created.status).toBe(201);
    expect(created.body.data.status).toBe("PROPOSED");

    const approved = await request(app)
      .patch(`/api/v1/decisions/${created.body.data.id}`)
      .set(bearer(ownerToken))
      .send({ status: "APPROVED" });
    expect(approved.status).toBe(200);
    expect(approved.body.data.status).toBe("APPROVED");
    expect(approved.body.data.decidedByUserId).toBeTypeOf("string");
    expect(approved.body.data.decidedAt).toBeTypeOf("string");

    const viewerApprove = await request(app)
      .patch(`/api/v1/decisions/${created.body.data.id}`)
      .set(bearer(viewerToken))
      .send({ status: "REJECTED" });
    expect(viewerApprove.status).toBe(403);

    const viewerList = await request(app)
      .get(`/api/v1/workspaces/${workspace.id}/decisions`)
      .set(bearer(viewerToken));
    expect(viewerList.status).toBe(200);
    expect(viewerList.body.data.items).toHaveLength(1);

    const outsider = await registerUser(app, { email: "collab-outsider@example.com" });
    const outsiderToken = (await loginUser(app, outsider.email, outsider.password)).accessToken;
    const outsiderList = await request(app)
      .get(`/api/v1/workspaces/${workspace.id}/decisions`)
      .set(bearer(outsiderToken));
    expect(outsiderList.status).toBe(404);

    const activity = await request(app)
      .get(`/api/v1/workspaces/${workspace.id}/activity`)
      .set(bearer(viewerToken));
    const actions = activity.body.data.items.map((item: { action: string }) => item.action);
    expect(actions).toContain("DECISION_CREATED");
    expect(actions).toContain("DECISION_UPDATED");
  });
});

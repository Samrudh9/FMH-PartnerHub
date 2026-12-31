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

describe("analytics", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("computes organisation-scoped overview and partnership metrics", async () => {
    const { ownerToken, ownerOrg, partnership } = await setupPartnership(app);
    const outsider = await registerUser(app, { email: "analytics-outsider@example.com" });
    const outsiderToken = (await loginUser(app, outsider.email, outsider.password)).accessToken;

    await request(app)
      .post("/api/v1/outreach")
      .set(bearer(ownerToken))
      .send({
        partnershipId: partnership.id,
        type: "EMAIL",
        subject: "Outreach",
        occurredAt: new Date().toISOString(),
      });
    const followUp = await request(app)
      .post("/api/v1/follow-ups")
      .set(bearer(ownerToken))
      .send({
        partnershipId: partnership.id,
        title: "Overdue follow-up",
        dueAt: new Date(Date.now() - 1000).toISOString(),
      });
    expect(followUp.status).toBe(201);
    await request(app)
      .post(`/api/v1/partnerships/${partnership.id}/stage-transitions`)
      .set(bearer(ownerToken))
      .send({ stage: "NEGOTIATION" });

    const overview = await request(app)
      .get(`/api/v1/analytics/overview?organisationId=${ownerOrg.id}`)
      .set(bearer(ownerToken));
    expect(overview.status).toBe(200);
    expect(overview.body.data.partnerships).toMatchObject({ total: 1, active: 1 });
    expect(overview.body.data.partnerships.byStage.NEGOTIATION).toBe(1);
    expect(overview.body.data.outreach).toMatchObject({ total: 1, last30Days: 1 });
    expect(overview.body.data.outreach.byType.EMAIL).toBe(1);
    expect(overview.body.data.followUps).toMatchObject({
      total: 1,
      pending: 1,
      overdue: 1,
      completed: 0,
    });

    const partnerships = await request(app)
      .get(`/api/v1/analytics/partnerships?organisationId=${ownerOrg.id}`)
      .set(bearer(ownerToken));
    expect(partnerships.status).toBe(200);
    expect(partnerships.body.data).toMatchObject({
      total: 1,
      active: 1,
      agreed: 0,
      transitionsLast30Days: 2,
    });

    const forbidden = await request(app)
      .get(`/api/v1/analytics/overview?organisationId=${ownerOrg.id}`)
      .set(bearer(outsiderToken));
    expect(forbidden.status).toBe(404);

    const invalidQuery = await request(app)
      .get("/api/v1/analytics/overview")
      .set(bearer(ownerToken));
    expect(invalidQuery.status).toBe(422);
  });

  it("computes workspace analytics with empty-dataset handling", async () => {
    const { ownerToken, owner, partnership } = await setupPartnership(app);
    const workspace = await createWorkspaceForPartnership(app, ownerToken, partnership.id);

    const empty = await request(app)
      .get(`/api/v1/workspaces/${workspace.id}/analytics`)
      .set(bearer(ownerToken));
    expect(empty.status).toBe(200);
    expect(empty.body.data.milestones).toMatchObject({ total: 0, completionRate: 0 });
    expect(empty.body.data.tasks).toMatchObject({ total: 0, completionRate: 0, overdue: 0 });
    expect(empty.body.data.members).toBe(1);

    const milestone = await request(app)
      .post(`/api/v1/workspaces/${workspace.id}/milestones`)
      .set(bearer(ownerToken))
      .send({ title: "Milestone 1" });
    await request(app)
      .post(`/api/v1/milestones/${milestone.body.data.id}/tasks`)
      .set(bearer(ownerToken))
      .send({ title: "Task 1", dueAt: new Date(Date.now() - 1000).toISOString() });
    const task2 = await request(app)
      .post(`/api/v1/milestones/${milestone.body.data.id}/tasks`)
      .set(bearer(ownerToken))
      .send({ title: "Task 2" });
    await request(app)
      .patch(`/api/v1/tasks/${task2.body.data.id}`)
      .set(bearer(ownerToken))
      .send({ status: "DONE" });
    await request(app)
      .patch(`/api/v1/milestones/${milestone.body.data.id}`)
      .set(bearer(ownerToken))
      .send({ status: "COMPLETED" });

    const populated = await request(app)
      .get(`/api/v1/workspaces/${workspace.id}/analytics`)
      .set(bearer(ownerToken));
    expect(populated.status).toBe(200);
    expect(populated.body.data.milestones).toMatchObject({
      total: 1,
      completed: 1,
      completionRate: 100,
    });
    expect(populated.body.data.tasks).toMatchObject({
      total: 2,
      completed: 1,
      overdue: 1,
      completionRate: 50,
    });

    const outsider = await registerUser(app, { email: "ws-analytics-out@example.com" });
    const outsiderToken = (await loginUser(app, outsider.email, outsider.password)).accessToken;
    const denied = await request(app)
      .get(`/api/v1/workspaces/${workspace.id}/analytics`)
      .set(bearer(outsiderToken));
    expect(denied.status).toBe(404);
    expect(owner.user.id).toBeTruthy();
    expect(await prisma.task.count()).toBe(2);
  });
});

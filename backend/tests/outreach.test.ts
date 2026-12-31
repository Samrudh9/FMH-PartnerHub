import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";
import {
  bearer,
  loginUser,
  registerUser,
  resetDatabase,
  setupPartnership,
} from "./helpers.js";

const app = createApp();

describe("outreach and follow-ups", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("records and lists scoped outreach activities", async () => {
    const { ownerToken, ownerOrg, partnership } = await setupPartnership(app);
    const outsider = await registerUser(app, { email: "outreach-outsider@example.com" });
    const outsiderToken = (await loginUser(app, outsider.email, outsider.password)).accessToken;

    const created = await request(app)
      .post("/api/v1/outreach")
      .set(bearer(ownerToken))
      .send({
        partnershipId: partnership.id,
        type: "CALL",
        subject: "Discovery call",
        notes: "Discussed goals",
        occurredAt: new Date().toISOString(),
      });
    expect(created.status).toBe(201);
    expect(created.body.data.type).toBe("CALL");

    const orgActivity = await request(app)
      .post("/api/v1/outreach")
      .set(bearer(ownerToken))
      .send({
        organisationId: ownerOrg.id,
        type: "MEETING",
        subject: "Internal prep",
        occurredAt: new Date().toISOString(),
      });
    expect(orgActivity.status).toBe(201);

    const list = await request(app)
      .get("/api/v1/outreach?type=CALL")
      .set(bearer(ownerToken));
    expect(list.status).toBe(200);
    expect(list.body.data.items).toHaveLength(1);
    expect(list.body.data.pagination.total).toBe(1);

    const outsiderList = await request(app)
      .get("/api/v1/outreach")
      .set(bearer(outsiderToken));
    expect(outsiderList.status).toBe(200);
    expect(outsiderList.body.data.items).toHaveLength(0);

    const outsiderCreate = await request(app)
      .post("/api/v1/outreach")
      .set(bearer(outsiderToken))
      .send({
        organisationId: ownerOrg.id,
        type: "EMAIL",
        subject: "Nope",
        occurredAt: new Date().toISOString(),
      });
    expect(outsiderCreate.status).toBe(404);

    const badScope = await request(app)
      .post("/api/v1/outreach")
      .set(bearer(ownerToken))
      .send({ type: "EMAIL", subject: "No scope", occurredAt: new Date().toISOString() });
    expect(badScope.status).toBe(422);
  });

  it("enforces creator/manager update permissions", async () => {
    const { owner, ownerOrg, ownerToken, partnership } = await setupPartnership(app);
    const plain = await registerUser(app, { email: "outreach-member@example.com" });
    const plainToken = (await loginUser(app, plain.email, plain.password)).accessToken;
    await prisma.organisationMember.create({
      data: { organisationId: ownerOrg.id, userId: plain.user.id, role: "MEMBER" },
    });

    const created = await request(app)
      .post("/api/v1/outreach")
      .set(bearer(plainToken))
      .send({
        partnershipId: partnership.id,
        type: "EMAIL",
        subject: "Sent materials",
        occurredAt: new Date().toISOString(),
      });
    expect(created.status).toBe(201);

    const creatorUpdate = await request(app)
      .patch(`/api/v1/outreach/${created.body.data.id}`)
      .set(bearer(plainToken))
      .send({ subject: "Sent updated materials" });
    expect(creatorUpdate.status).toBe(200);

    const otherMember = await registerUser(app, { email: "outreach-other@example.com" });
    const otherMemberToken = (await loginUser(app, otherMember.email, otherMember.password)).accessToken;
    await prisma.organisationMember.create({
      data: { organisationId: ownerOrg.id, userId: otherMember.user.id, role: "MEMBER" },
    });
    const forbidden = await request(app)
      .patch(`/api/v1/outreach/${created.body.data.id}`)
      .set(bearer(otherMemberToken))
      .send({ subject: "Hijack" });
    expect(forbidden.status).toBe(403);

    const managerUpdate = await request(app)
      .patch(`/api/v1/outreach/${created.body.data.id}`)
      .set(bearer(ownerToken))
      .send({ notes: "Manager note" });
    expect(managerUpdate.status).toBe(200);
    expect(managerUpdate.body.data.notes).toBe("Manager note");

    const outsider = await registerUser(app, { email: "outreach-x@example.com" });
    const outsiderToken = (await loginUser(app, outsider.email, outsider.password)).accessToken;
    const outsiderUpdate = await request(app)
      .patch(`/api/v1/outreach/${created.body.data.id}`)
      .set(bearer(outsiderToken))
      .send({ subject: "Nope" });
    expect(outsiderUpdate.status).toBe(404);
    expect(owner.user.id).toBeTruthy();
  });

  it("creates follow-ups, assigns within scope, notifies and completes them", async () => {
    const { ownerToken, partnerToken, partner, ownerOrg, partnership } = await setupPartnership(app);
    const activity = await request(app)
      .post("/api/v1/outreach")
      .set(bearer(ownerToken))
      .send({
        partnershipId: partnership.id,
        type: "CALL",
        subject: "Follow-up trigger",
        occurredAt: new Date().toISOString(),
      });
    expect(activity.status).toBe(201);

    const outsider = await registerUser(app, { email: "assignee-outsider@example.com" });
    const invalidAssign = await request(app)
      .post("/api/v1/follow-ups")
      .set(bearer(ownerToken))
      .send({
        outreachActivityId: activity.body.data.id,
        title: "Send proposal",
        assignedToUserId: outsider.user.id,
      });
    expect(invalidAssign.status).toBe(403);

    const created = await request(app)
      .post("/api/v1/follow-ups")
      .set(bearer(ownerToken))
      .send({
        outreachActivityId: activity.body.data.id,
        title: "Send proposal",
        dueAt: new Date(Date.now() + 86_400_000).toISOString(),
        assignedToUserId: partner.user.id,
      });
    expect(created.status).toBe(201);
    expect(created.body.data.status).toBe("PENDING");
    expect(created.body.data.partnershipId).toBe(partnership.id);

    const notifications = await request(app)
      .get("/api/v1/notifications?unreadOnly=true")
      .set(bearer(partnerToken));
    expect(notifications.status).toBe(200);
    expect(notifications.body.data.items).toHaveLength(1);
    expect(notifications.body.data.items[0].type).toBe("FOLLOW_UP_ASSIGNED");
    expect(notifications.body.data.unreadCount).toBe(1);

    const assigneeComplete = await request(app)
      .patch(`/api/v1/follow-ups/${created.body.data.id}`)
      .set(bearer(partnerToken))
      .send({ status: "COMPLETED" });
    expect(assigneeComplete.status).toBe(200);
    expect(assigneeComplete.body.data.status).toBe("COMPLETED");
    expect(assigneeComplete.body.data.completedAt).toBeTypeOf("string");

    const list = await request(app)
      .get(`/api/v1/follow-ups?organisationId=${ownerOrg.id}`)
      .set(bearer(ownerToken));
    expect(list.status).toBe(200);

    const outsiderUpdate = await request(app)
      .patch(`/api/v1/follow-ups/${created.body.data.id}`)
      .set(bearer((await loginUser(app, outsider.email, outsider.password)).accessToken))
      .send({ title: "Hijack" });
    expect(outsiderUpdate.status).toBe(404);
  });
});

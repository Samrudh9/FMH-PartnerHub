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

describe("partnerships", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("creates a partnership with initial stage history and validates input", async () => {
    const { ownerToken, ownerOrg, partnerOrg } = await setupPartnership(app);

    const list = await request(app)
      .get("/api/v1/partnerships")
      .set(bearer(ownerToken));
    expect(list.status).toBe(200);
    expect(list.body.data.items).toHaveLength(1);
    expect(list.body.data.items[0].stage).toBe("IDENTIFIED");

    const detail = await request(app)
      .get(`/api/v1/partnerships/${list.body.data.items[0].id}`)
      .set(bearer(ownerToken));
    expect(detail.status).toBe(200);
    expect(detail.body.data.stageHistory).toHaveLength(1);
    expect(detail.body.data.stageHistory[0]).toMatchObject({
      fromStage: null,
      toStage: "IDENTIFIED",
    });

    const sameOrg = await request(app)
      .post("/api/v1/partnerships")
      .set(bearer(ownerToken))
      .send({
        title: "Self",
        ownerOrganisationId: ownerOrg.id,
        partnerOrganisationId: ownerOrg.id,
      });
    expect(sameOrg.status).toBe(409);
    expect(sameOrg.body.code).toBe("SAME_ORGANISATION");

    const unknownOwner = await request(app)
      .post("/api/v1/partnerships")
      .set(bearer(ownerToken))
      .send({ title: "Nope", ownerOrganisationId: partnerOrg.id });
    expect(unknownOwner.status).toBe(404);
  });

  it("scopes partnership access to participating organisations", async () => {
    const { ownerToken, partnerToken, partnership } = await setupPartnership(app);
    const outsider = await registerUser(app, { email: "outsider@example.com" });
    const outsiderToken = (await loginUser(app, outsider.email, outsider.password)).accessToken;

    const partnerDetail = await request(app)
      .get(`/api/v1/partnerships/${partnership.id}`)
      .set(bearer(partnerToken));
    expect(partnerDetail.status).toBe(200);

    const outsiderDetail = await request(app)
      .get(`/api/v1/partnerships/${partnership.id}`)
      .set(bearer(outsiderToken));
    expect(outsiderDetail.status).toBe(404);

    const outsiderList = await request(app)
      .get("/api/v1/partnerships")
      .set(bearer(outsiderToken));
    expect(outsiderList.status).toBe(200);
    expect(outsiderList.body.data.items).toHaveLength(0);

    const outsiderPatch = await request(app)
      .patch(`/api/v1/partnerships/${partnership.id}`)
      .set(bearer(outsiderToken))
      .send({ title: "Hijack" });
    expect(outsiderPatch.status).toBe(404);

    const outsiderTransition = await request(app)
      .post(`/api/v1/partnerships/${partnership.id}/stage-transitions`)
      .set(bearer(outsiderToken))
      .send({ stage: "QUALIFYING" });
    expect(outsiderTransition.status).toBe(404);
  });

  it("enforces org role permissions and records stage transitions", async () => {
    const { owner, ownerOrg, ownerToken, partnerToken, partnership } = await setupPartnership(app);
    const memberUser = await registerUser(app, { email: "plain@example.com" });
    const memberToken = (await loginUser(app, memberUser.email, memberUser.password)).accessToken;
    await prisma.organisationMember.create({
      data: { organisationId: ownerOrg.id, userId: memberUser.user.id, role: "MEMBER" },
    });

    const memberPatch = await request(app)
      .patch(`/api/v1/partnerships/${partnership.id}`)
      .set(bearer(memberToken))
      .send({ title: "Changed" });
    expect(memberPatch.status).toBe(403);

    const updated = await request(app)
      .patch(`/api/v1/partnerships/${partnership.id}`)
      .set(bearer(partnerToken))
      .send({ title: "Renamed Alliance", description: "Updated" });
    expect(updated.status).toBe(200);
    expect(updated.body.data.title).toBe("Renamed Alliance");

    const transition = await request(app)
      .post(`/api/v1/partnerships/${partnership.id}/stage-transitions`)
      .set(bearer(ownerToken))
      .send({ stage: "QUALIFYING", note: "Initial call completed" });
    expect(transition.status).toBe(201);
    expect(transition.body.data.partnership.stage).toBe("QUALIFYING");
    expect(transition.body.data.transition).toMatchObject({
      fromStage: "IDENTIFIED",
      toStage: "QUALIFYING",
      changedByUserId: owner.user.id,
    });

    const unchanged = await request(app)
      .post(`/api/v1/partnerships/${partnership.id}/stage-transitions`)
      .set(bearer(ownerToken))
      .send({ stage: "QUALIFYING" });
    expect(unchanged.status).toBe(409);
    expect(unchanged.body.code).toBe("STAGE_UNCHANGED");

    const detail = await request(app)
      .get(`/api/v1/partnerships/${partnership.id}`)
      .set(bearer(ownerToken));
    expect(detail.body.data.stageHistory).toHaveLength(2);
  });

  it("filters and paginates partnerships", async () => {
    const { ownerToken, partnerToken, ownerOrg, partnerOrg } = await setupPartnership(app);
    await request(app)
      .post("/api/v1/partnerships")
      .set(bearer(ownerToken))
      .send({
        title: "Another Alliance",
        ownerOrganisationId: ownerOrg.id,
        partnerOrganisationId: partnerOrg.id,
      });

    const filtered = await request(app)
      .get(`/api/v1/partnerships?organisationId=${partnerOrg.id}&q=strategic&limit=1`)
      .set(bearer(partnerToken));
    expect(filtered.status).toBe(200);
    expect(filtered.body.data.items).toHaveLength(1);
    expect(filtered.body.data.pagination.total).toBe(1);

    const tooLarge = await request(app)
      .get("/api/v1/partnerships?limit=500")
      .set(bearer(ownerToken));
    expect(tooLarge.status).toBe(422);
  });
});

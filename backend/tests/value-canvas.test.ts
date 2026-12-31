import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { bearer, registerUser, loginUser, resetDatabase, setupPartnership } from "./helpers.js";

const app = createApp();

describe("mutual value canvas", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("creates, retrieves and updates a canvas with validated structure", async () => {
    const { ownerToken, partnerToken, partner, partnership } = await setupPartnership(app);

    const created = await request(app)
      .post(`/api/v1/partnerships/${partnership.id}/value-canvas`)
      .set(bearer(ownerToken))
      .send({
        title: "Shared Value Plan",
        summary: "Mutual growth",
        contributions: [{ description: "Access to distribution", expectedBenefit: "Coverage" }],
        objectives: [{ title: "Launch pilot", successCriteria: "10 customers" }],
        resources: ["Marketing budget"],
        risks: [{ title: "Timeline", severity: "HIGH" }],
        dependencies: ["Legal review"],
        successCriteria: ["Signed pilot agreement"],
      });
    expect(created.status).toBe(201);
    expect(created.body.data.title).toBe("Shared Value Plan");
    expect(created.body.data.contributions).toHaveLength(1);
    expect(created.body.data.risks[0].severity).toBe("HIGH");

    const duplicate = await request(app)
      .post(`/api/v1/partnerships/${partnership.id}/value-canvas`)
      .set(bearer(partnerToken))
      .send({ title: "Second" });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.code).toBe("CANVAS_EXISTS");

    const fetched = await request(app)
      .get(`/api/v1/partnerships/${partnership.id}/value-canvas`)
      .set(bearer(partnerToken));
    expect(fetched.status).toBe(200);
    expect(fetched.body.data.objectives).toHaveLength(1);

    const updated = await request(app)
      .patch(`/api/v1/value-canvases/${created.body.data.id}`)
      .set(bearer(partnerToken))
      .send({ status: "ACTIVE", resources: ["Budget", "Staff"] });
    expect(updated.status).toBe(200);
    expect(updated.body.data.status).toBe("ACTIVE");
    expect(updated.body.data.resources).toEqual(["Budget", "Staff"]);
    expect(updated.body.data.updatedByUserId).toBe(partner.user.id);
  });

  it("rejects invalid payloads and non-participants", async () => {
    const { ownerToken, partnership } = await setupPartnership(app);
    const outsider = await registerUser(app, { email: "canvas-outsider@example.com" });
    const outsiderToken = (await loginUser(app, outsider.email, outsider.password)).accessToken;

    const invalid = await request(app)
      .post(`/api/v1/partnerships/${partnership.id}/value-canvas`)
      .set(bearer(ownerToken))
      .send({ title: "Bad", risks: [{ title: "x", severity: "EXTREME" }] });
    expect(invalid.status).toBe(422);

    const outsiderCreate = await request(app)
      .post(`/api/v1/partnerships/${partnership.id}/value-canvas`)
      .set(bearer(outsiderToken))
      .send({ title: "Nope" });
    expect(outsiderCreate.status).toBe(404);

    const missing = await request(app)
      .get(`/api/v1/partnerships/${partnership.id}/value-canvas`)
      .set(bearer(ownerToken));
    expect(missing.status).toBe(404);

    const created = await request(app)
      .post(`/api/v1/partnerships/${partnership.id}/value-canvas`)
      .set(bearer(ownerToken))
      .send({ title: "Canvas" });
    expect(created.status).toBe(201);

    const outsiderUpdate = await request(app)
      .patch(`/api/v1/value-canvases/${created.body.data.id}`)
      .set(bearer(outsiderToken))
      .send({ title: "Hijack" });
    expect(outsiderUpdate.status).toBe(404);
  });
});

import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";
import { bearer, loginUser, registerUser, resetDatabase } from "./helpers.js";

const app = createApp();

async function createOrganisation(accessToken: string, name = "Acme Partners") {
  const res = await request(app)
    .post("/api/v1/organisations")
    .set(bearer(accessToken))
    .send({ name, industry: "Technology" });
  if (res.status !== 201) {
    throw new Error(`Create organisation failed with ${res.status}: ${JSON.stringify(res.body)}`);
  }
  return res.body.data as { id: string; name: string; role: string };
}

describe("organisations", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("requires authentication", async () => {
    const res = await request(app).post("/api/v1/organisations").send({ name: "Acme" });
    expect(res.status).toBe(401);
  });

  it("creates an organisation with the caller as owner", async () => {
    const { email, password, user } = await registerUser(app);
    const { accessToken } = await loginUser(app, email, password);

    const res = await request(app)
      .post("/api/v1/organisations")
      .set(bearer(accessToken))
      .send({ name: "Acme Partners", description: "Strategic alliances", website: "https://acme.example.com" });

    expect(res.status).toBe(201);
    expect(res.body.data.name).toBe("Acme Partners");
    expect(res.body.data.role).toBe("OWNER");

    const membership = await prisma.organisationMember.findUnique({
      where: { organisationId_userId: { organisationId: res.body.data.id, userId: user.id } },
    });
    expect(membership?.role).toBe("OWNER");
  });

  it("lists, reads and lists members only for accessible organisations", async () => {
    const owner = await registerUser(app, { email: "owner@example.com" });
    const outsider = await registerUser(app, { email: "outsider@example.com" });
    const ownerToken = (await loginUser(app, owner.email, owner.password)).accessToken;
    const outsiderToken = (await loginUser(app, outsider.email, outsider.password)).accessToken;

    const org = await createOrganisation(ownerToken);

    const list = await request(app).get("/api/v1/organisations").set(bearer(ownerToken));
    expect(list.status).toBe(200);
    expect(list.body.data.items).toHaveLength(1);
    expect(list.body.data.items[0].id).toBe(org.id);
    expect(list.body.data.pagination).toEqual({ page: 1, limit: 20, total: 1, totalPages: 1 });

    const get = await request(app)
      .get(`/api/v1/organisations/${org.id}`)
      .set(bearer(ownerToken));
    expect(get.status).toBe(200);
    expect(get.body.data.role).toBe("OWNER");

    const members = await request(app)
      .get(`/api/v1/organisations/${org.id}/members`)
      .set(bearer(ownerToken));
    expect(members.status).toBe(200);
    expect(members.body.data.items).toHaveLength(1);
    expect(members.body.data.items[0]).toMatchObject({
      userId: owner.user.id,
      email: "owner@example.com",
      role: "OWNER",
    });
    expect(members.body.data.items[0]).not.toHaveProperty("passwordHash");
    expect(JSON.stringify(members.body)).not.toContain("passwordHash");

    const outsiderList = await request(app).get("/api/v1/organisations").set(bearer(outsiderToken));
    expect(outsiderList.status).toBe(200);
    expect(outsiderList.body.data.items).toHaveLength(0);

    const outsiderGet = await request(app)
      .get(`/api/v1/organisations/${org.id}`)
      .set(bearer(outsiderToken));
    expect(outsiderGet.status).toBe(404);

    const outsiderMembers = await request(app)
      .get(`/api/v1/organisations/${org.id}/members`)
      .set(bearer(outsiderToken));
    expect(outsiderMembers.status).toBe(404);

    const outsiderPatch = await request(app)
      .patch(`/api/v1/organisations/${org.id}`)
      .set(bearer(outsiderToken))
      .send({ name: "Hijacked" });
    expect(outsiderPatch.status).toBe(404);
  });

  it("enforces owner/admin update permission and member read access", async () => {
    const owner = await registerUser(app, { email: "owner@example.com" });
    const member = await registerUser(app, { email: "member@example.com" });
    const admin = await registerUser(app, { email: "admin@example.com" });
    const ownerToken = (await loginUser(app, owner.email, owner.password)).accessToken;
    const memberToken = (await loginUser(app, member.email, member.password)).accessToken;
    const adminToken = (await loginUser(app, admin.email, admin.password)).accessToken;

    const org = await createOrganisation(ownerToken);
    await prisma.organisationMember.createMany({
      data: [
        { organisationId: org.id, userId: member.user.id, role: "MEMBER" },
        { organisationId: org.id, userId: admin.user.id, role: "ADMIN" },
      ],
    });

    const memberGet = await request(app)
      .get(`/api/v1/organisations/${org.id}`)
      .set(bearer(memberToken));
    expect(memberGet.status).toBe(200);
    expect(memberGet.body.data.role).toBe("MEMBER");

    const memberPatch = await request(app)
      .patch(`/api/v1/organisations/${org.id}`)
      .set(bearer(memberToken))
      .send({ name: "Changed by member" });
    expect(memberPatch.status).toBe(403);
    expect(memberPatch.body.code).toBe("FORBIDDEN");

    const adminPatch = await request(app)
      .patch(`/api/v1/organisations/${org.id}`)
      .set(bearer(adminToken))
      .send({ description: "Updated by admin", website: null });
    expect(adminPatch.status).toBe(200);
    expect(adminPatch.body.data.description).toBe("Updated by admin");
    expect(adminPatch.body.data.website).toBeNull();
    expect(adminPatch.body.data.role).toBe("ADMIN");
  });

  it("validates organisation payloads and identifiers", async () => {
    const { email, password } = await registerUser(app);
    const { accessToken } = await loginUser(app, email, password);

    const badWebsite = await request(app)
      .post("/api/v1/organisations")
      .set(bearer(accessToken))
      .send({ name: "Acme", website: "javascript:alert(1)" });
    expect(badWebsite.status).toBe(422);

    const emptyPatch = await request(app)
      .patch("/api/v1/organisations/00000000-0000-4000-8000-000000000000")
      .set(bearer(accessToken))
      .send({});
    expect(emptyPatch.status).toBe(422);

    const badId = await request(app)
      .get("/api/v1/organisations/not-a-uuid")
      .set(bearer(accessToken));
    expect(badId.status).toBe(422);
  });

  it("searches and filters the authenticated organisation directory", async () => {
    const first = await registerUser(app, { email: "directory-a@example.com" });
    const second = await registerUser(app, { email: "directory-b@example.com" });
    const firstToken = (await loginUser(app, first.email, first.password)).accessToken;
    const secondToken = (await loginUser(app, second.email, second.password)).accessToken;

    const logistics = await request(app)
      .post("/api/v1/organisations")
      .set(bearer(firstToken))
      .send({ name: "Northwind Logistics", industry: "Logistics", description: "Freight" });
    expect(logistics.status).toBe(201);
    await request(app)
      .post("/api/v1/organisations")
      .set(bearer(secondToken))
      .send({ name: "Contoso Health", industry: "Healthcare" });

    const unauth = await request(app).get("/api/v1/organisations/directory");
    expect(unauth.status).toBe(401);

    const search = await request(app)
      .get("/api/v1/organisations/directory?q=freight")
      .set(bearer(secondToken));
    expect(search.status).toBe(200);
    expect(search.body.data.items).toHaveLength(1);
    expect(search.body.data.items[0]).toMatchObject({
      id: logistics.body.data.id,
      name: "Northwind Logistics",
    });
    expect(search.body.data.items[0]).not.toHaveProperty("role");
    expect(search.body.data.items[0]).not.toHaveProperty("members");

    const industry = await request(app)
      .get("/api/v1/organisations/directory?industry=healthcare")
      .set(bearer(firstToken));
    expect(industry.status).toBe(200);
    expect(industry.body.data.items).toHaveLength(1);
    expect(industry.body.data.items[0].name).toBe("Contoso Health");
    expect(industry.body.data.pagination.total).toBe(1);

    const invalid = await request(app)
      .get("/api/v1/organisations/directory?limit=500")
      .set(bearer(firstToken));
    expect(invalid.status).toBe(422);
  });

  it("paginates organisation lists with bounded limits", async () => {
    const { email, password } = await registerUser(app);
    const { accessToken } = await loginUser(app, email, password);
    await createOrganisation(accessToken, "One");
    await createOrganisation(accessToken, "Two");
    await createOrganisation(accessToken, "Three");

    const page = await request(app)
      .get("/api/v1/organisations?page=2&limit=2")
      .set(bearer(accessToken));
    expect(page.status).toBe(200);
    expect(page.body.data.items).toHaveLength(1);
    expect(page.body.data.pagination).toEqual({ page: 2, limit: 2, total: 3, totalPages: 2 });

    const tooLarge = await request(app)
      .get("/api/v1/organisations?limit=1000")
      .set(bearer(accessToken));
    expect(tooLarge.status).toBe(422);
  });
});

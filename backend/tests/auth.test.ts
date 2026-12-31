import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";
import {
  bearer,
  defaultPassword,
  getSetCookie,
  loginUser,
  registerUser,
  resetDatabase,
} from "./helpers.js";

const app = createApp();

describe("authentication and user profile", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("registers a user without exposing sensitive fields", async () => {
    const res = await request(app).post("/api/v1/auth/register").send({
      email: "Alice@Example.com",
      password: defaultPassword,
      name: "Alice",
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.email).toBe("alice@example.com");
    expect(res.body.data).not.toHaveProperty("passwordHash");
    expect(JSON.stringify(res.body)).not.toContain("passwordHash");
    expect(res.body.data).not.toHaveProperty("password");
  });

  it("rejects invalid registration input and duplicate emails", async () => {
    const invalid = await request(app).post("/api/v1/auth/register").send({
      email: "not-an-email",
      password: "short",
      name: "",
      role: "OWNER",
    });
    expect(invalid.status).toBe(422);
    expect(invalid.body.code).toBe("VALIDATION_ERROR");
    expect(Array.isArray(invalid.body.details)).toBe(true);

    const { email } = await registerUser(app);
    const duplicate = await request(app).post("/api/v1/auth/register").send({
      email,
      password: defaultPassword,
      name: "Duplicate",
    });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.code).toBe("EMAIL_IN_USE");
  });

  it("rejects invalid credentials with a generic error", async () => {
    const { email } = await registerUser(app);
    const wrongPassword = await request(app)
      .post("/api/v1/auth/login")
      .send({ email, password: "wrong-password-value" });
    expect(wrongPassword.status).toBe(401);
    expect(wrongPassword.body.code).toBe("INVALID_CREDENTIALS");

    const unknownEmail = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "nobody@example.com", password: defaultPassword });
    expect(unknownEmail.status).toBe(401);
    expect(unknownEmail.body.code).toBe("INVALID_CREDENTIALS");
  });

  it("logs in with an HttpOnly refresh cookie and accesses /users/me", async () => {
    const { email, password } = await registerUser(app);
    const login = await request(app).post("/api/v1/auth/login").send({ email, password });

    expect(login.status).toBe(200);
    expect(login.body.data.accessToken).toBeTypeOf("string");
    expect(login.body.data.user).not.toHaveProperty("passwordHash");
    expect(login.body.data).not.toHaveProperty("refreshToken");

    const setCookie = login.headers["set-cookie"];
    const cookieText = Array.isArray(setCookie) ? setCookie.join(";") : String(setCookie);
    expect(cookieText).toContain("fmh_refresh=");
    expect(cookieText).toContain("HttpOnly");
    expect(cookieText).toContain("Path=/api/v1/auth");

    const token = login.body.data.accessToken as string;
    const me = await request(app).get("/api/v1/users/me").set(bearer(token));
    expect(me.status).toBe(200);
    expect(me.body.data.email).toBe(email);
    expect(me.body.data).not.toHaveProperty("passwordHash");

    const unauthenticated = await request(app).get("/api/v1/users/me");
    expect(unauthenticated.status).toBe(401);
    expect(unauthenticated.body.code).toBe("UNAUTHENTICATED");
  });

  it("updates only the current user's name and rejects mass assignment", async () => {
    const { email, password } = await registerUser(app);
    const { accessToken } = await loginUser(app, email, password);

    const updated = await request(app)
      .patch("/api/v1/users/me")
      .set(bearer(accessToken))
      .send({ name: "Updated Name" });
    expect(updated.status).toBe(200);
    expect(updated.body.data.name).toBe("Updated Name");

    const massAssignment = await request(app)
      .patch("/api/v1/users/me")
      .set(bearer(accessToken))
      .send({ email: "attacker@example.com" });
    expect(massAssignment.status).toBe(422);

    const empty = await request(app).patch("/api/v1/users/me").set(bearer(accessToken)).send({});
    expect(empty.status).toBe(422);
  });

  it("rotates refresh tokens and revokes the family on reuse", async () => {
    const { email, password } = await registerUser(app);
    const login = await loginUser(app, email, password);
    const firstCookie = login.refreshCookie!;
    expect(firstCookie).toBeDefined();

    const refreshed = await request(app).post("/api/v1/auth/refresh").set("Cookie", firstCookie);
    expect(refreshed.status).toBe(200);
    const secondCookie = getSetCookie(refreshed, "fmh_refresh");
    expect(secondCookie).toBeDefined();
    expect(secondCookie).not.toBe(firstCookie);
    expect(refreshed.body.data.accessToken).toBeTypeOf("string");

    const reuse = await request(app).post("/api/v1/auth/refresh").set("Cookie", firstCookie);
    expect(reuse.status).toBe(401);
    expect(reuse.body.code).toBe("INVALID_REFRESH_TOKEN");

    const afterReuse = await request(app).post("/api/v1/auth/refresh").set("Cookie", secondCookie!);
    expect(afterReuse.status).toBe(401);

    const activeSessions = await prisma.refreshSession.count({
      where: { user: { email }, revokedAt: null },
    });
    expect(activeSessions).toBe(0);
  });

  it("rejects expired refresh sessions", async () => {
    const { email, password } = await registerUser(app);
    const login = await loginUser(app, email, password);
    await prisma.refreshSession.updateMany({
      where: { user: { email } },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    const res = await request(app).post("/api/v1/auth/refresh").set("Cookie", login.refreshCookie!);
    expect(res.status).toBe(401);
  });

  it("logout revokes the session so access and refresh tokens stop working", async () => {
    const { email, password } = await registerUser(app);
    const login = await loginUser(app, email, password);

    const logout = await request(app)
      .post("/api/v1/auth/logout")
      .set(bearer(login.accessToken))
      .set("Cookie", login.refreshCookie!);
    expect(logout.status).toBe(204);

    const me = await request(app).get("/api/v1/users/me").set(bearer(login.accessToken));
    expect(me.status).toBe(401);

    const refreshed = await request(app)
      .post("/api/v1/auth/refresh")
      .set("Cookie", login.refreshCookie!);
    expect(refreshed.status).toBe(401);

    const unauthenticatedLogout = await request(app).post("/api/v1/auth/logout");
    expect(unauthenticatedLogout.status).toBe(401);
  });

  it("rejects malformed JSON and invalid tokens safely", async () => {
    const badJson = await request(app)
      .post("/api/v1/auth/login")
      .set("Content-Type", "application/json")
      .send('{"email":');
    expect(badJson.status).toBe(400);
    expect(badJson.body.code).toBe("BAD_REQUEST");

    const badToken = await request(app).get("/api/v1/users/me").set(bearer("not-a-jwt"));
    expect(badToken.status).toBe(401);
    expect(badToken.body.code).toBe("INVALID_TOKEN");
  });
});

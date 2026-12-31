import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { prisma } from "../src/lib/prisma.js";
import { bearer, loginUser, registerUser, resetDatabase } from "./helpers.js";

const app = createApp();

describe("notifications", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("lists, marks read, marks all read and conceals other users' notifications", async () => {
    const user = await registerUser(app, { email: "notify-a@example.com" });
    const other = await registerUser(app, { email: "notify-b@example.com" });
    const userToken = (await loginUser(app, user.email, user.password)).accessToken;
    const otherToken = (await loginUser(app, other.email, other.password)).accessToken;

    const created = await prisma.notification.createMany({
      data: [
        {
          userId: user.user.id,
          type: "TEST",
          title: "First",
          message: "One",
        },
        {
          userId: user.user.id,
          type: "TEST",
          title: "Second",
          message: "Two",
        },
        {
          userId: other.user.id,
          type: "TEST",
          title: "Other",
          message: "Not visible",
        },
      ],
    });
    expect(created.count).toBe(3);

    const list = await request(app)
      .get("/api/v1/notifications?unreadOnly=true")
      .set(bearer(userToken));
    expect(list.status).toBe(200);
    expect(list.body.data.items).toHaveLength(2);
    expect(list.body.data.unreadCount).toBe(2);
    expect(JSON.stringify(list.body)).not.toContain("Not visible");

    const notificationId = list.body.data.items[0].id as string;

    const otherRead = await request(app)
      .patch(`/api/v1/notifications/${notificationId}/read`)
      .set(bearer(otherToken));
    expect(otherRead.status).toBe(404);

    const read = await request(app)
      .patch(`/api/v1/notifications/${notificationId}/read`)
      .set(bearer(userToken));
    expect(read.status).toBe(200);
    expect(read.body.data.readAt).toBeTypeOf("string");

    const idempotent = await request(app)
      .patch(`/api/v1/notifications/${notificationId}/read`)
      .set(bearer(userToken));
    expect(idempotent.status).toBe(200);

    const readAll = await request(app)
      .post("/api/v1/notifications/read-all")
      .set(bearer(userToken));
    expect(readAll.status).toBe(200);
    expect(readAll.body.data.updated).toBe(1);

    const unreadAfter = await request(app)
      .get("/api/v1/notifications?unreadOnly=true")
      .set(bearer(userToken));
    expect(unreadAfter.body.data.items).toHaveLength(0);
    expect(unreadAfter.body.data.unreadCount).toBe(0);

    const otherUnread = await request(app)
      .get("/api/v1/notifications?unreadOnly=true")
      .set(bearer(otherToken));
    expect(otherUnread.body.data.items).toHaveLength(1);
  });
});

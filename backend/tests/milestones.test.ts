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

async function setupWorkspaceWithMembers() {
  const base = await setupPartnership(app);
  const workspace = await createWorkspaceForPartnership(app, base.ownerToken, base.partnership.id);
  const editor = await registerUser(app, { email: "milestone-editor@example.com" });
  const editorToken = (await loginUser(app, editor.email, editor.password)).accessToken;
  const viewer = await registerUser(app, { email: "milestone-viewer@example.com" });
  const viewerToken = (await loginUser(app, viewer.email, viewer.password)).accessToken;
  await prisma.workspaceMember.createMany({
    data: [
      { workspaceId: workspace.id, userId: editor.user.id, role: "MEMBER" },
      { workspaceId: workspace.id, userId: viewer.user.id, role: "VIEWER" },
    ],
  });
  return { ...base, workspace, editor, editorToken, viewer, viewerToken };
}

async function createNonParticipatingOrganisation(app: ReturnType<typeof createApp>, token: string) {
  const res = await request(app)
    .post("/api/v1/organisations")
    .set(bearer(token))
    .send({ name: "Unrelated Org" });
  if (res.status !== 201) throw new Error("Failed to create org");
  return res.body.data as { id: string };
}

describe("milestones and tasks", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it("creates milestones and tasks with workspace role restrictions", async () => {
    const { ownerToken, workspace, editorToken, editor, viewer, viewerToken } =
      await setupWorkspaceWithMembers();

    const viewerCreate = await request(app)
      .post(`/api/v1/workspaces/${workspace.id}/milestones`)
      .set(bearer(viewerToken))
      .send({ title: "Viewer milestone" });
    expect(viewerCreate.status).toBe(403);

    const milestone = await request(app)
      .post(`/api/v1/workspaces/${workspace.id}/milestones`)
      .set(bearer(editorToken))
      .send({
        title: "Pilot launch",
        dueAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
      });
    expect(milestone.status).toBe(201);
    expect(milestone.body.data.status).toBe("NOT_STARTED");

    const invalidAssignee = await request(app)
      .post(`/api/v1/milestones/${milestone.body.data.id}/tasks`)
      .set(bearer(editorToken))
      .send({ title: "Assign outsider", assignedToUserId: viewer.user.id });
    // viewer is a workspace member, so assignment is allowed; verify non-member rejected below.
    expect(invalidAssignee.status).toBe(201);

    const nonMember = await registerUser(app, { email: "task-nonmember@example.com" });
    const rejectedAssignee = await request(app)
      .post(`/api/v1/milestones/${milestone.body.data.id}/tasks`)
      .set(bearer(editorToken))
      .send({ title: "Assign non-member", assignedToUserId: nonMember.user.id });
    expect(rejectedAssignee.status).toBe(403);

    const unrelatedUser = await registerUser(app, { email: "unrelated-org@example.com" });
    const unrelatedToken = (await loginUser(app, unrelatedUser.email, unrelatedUser.password))
      .accessToken;
    const unrelatedOrg = await createNonParticipatingOrganisation(app, unrelatedToken);
    const forbiddenOrg = await request(app)
      .post(`/api/v1/milestones/${milestone.body.data.id}/tasks`)
      .set(bearer(editorToken))
      .send({ title: "Assign outsider org", assignedOrganisationId: unrelatedOrg.id });
    expect(forbiddenOrg.status).toBe(403);

    const task = await request(app)
      .post(`/api/v1/milestones/${milestone.body.data.id}/tasks`)
      .set(bearer(editorToken))
      .send({
        title: "Draft pilot plan",
        assignedToUserId: editor.user.id,
        dueAt: new Date(Date.now() - 1000).toISOString(),
      });
    expect(task.status).toBe(201);
    expect(task.body.data.isOverdue).toBe(true);

    const viewerTaskList = await request(app)
      .get(`/api/v1/workspaces/${workspace.id}/milestones`)
      .set(bearer(viewerToken));
    expect(viewerTaskList.status).toBe(200);
    expect(viewerTaskList.body.data.items[0].tasks).toHaveLength(2);

    const viewerTaskUpdate = await request(app)
      .patch(`/api/v1/tasks/${task.body.data.id}`)
      .set(bearer(viewerToken))
      .send({ status: "DONE" });
    expect(viewerTaskUpdate.status).toBe(403);

    const editorCompleteTask = await request(app)
      .patch(`/api/v1/tasks/${task.body.data.id}`)
      .set(bearer(editorToken))
      .send({ status: "DONE" });
    expect(editorCompleteTask.status).toBe(200);
    expect(editorCompleteTask.body.data.completedAt).toBeTypeOf("string");
    expect(editorCompleteTask.body.data.isOverdue).toBe(false);

    const assigneeOnlyUser = await registerUser(app, { email: "assignee-only@example.com" });
    const assigneeToken = (
      await loginUser(app, assigneeOnlyUser.email, assigneeOnlyUser.password)
    ).accessToken;
    await prisma.workspaceMember.create({
      data: { workspaceId: workspace.id, userId: assigneeOnlyUser.user.id, role: "VIEWER" },
    });
    const assignedTask = await request(app)
      .post(`/api/v1/milestones/${milestone.body.data.id}/tasks`)
      .set(bearer(ownerToken))
      .send({ title: "Assigned status task", assignedToUserId: assigneeOnlyUser.user.id });
    expect(assignedTask.status).toBe(201);

    const notifications = await request(app)
      .get("/api/v1/notifications")
      .set(bearer(assigneeToken));
    expect(notifications.body.data.items[0].type).toBe("TASK_ASSIGNED");

    const assigneeStatus = await request(app)
      .patch(`/api/v1/tasks/${assignedTask.body.data.id}`)
      .set(bearer(assigneeToken))
      .send({ status: "IN_PROGRESS" });
    expect(assigneeStatus.status).toBe(200);

    const assigneeTitle = await request(app)
      .patch(`/api/v1/tasks/${assignedTask.body.data.id}`)
      .set(bearer(assigneeToken))
      .send({ title: "Not allowed" });
    expect(assigneeTitle.status).toBe(403);

    const completedMilestone = await request(app)
      .patch(`/api/v1/milestones/${milestone.body.data.id}`)
      .set(bearer(editorToken))
      .send({ status: "COMPLETED" });
    expect(completedMilestone.status).toBe(200);
    expect(completedMilestone.body.data.completedAt).toBeTypeOf("string");
  });

  it("blocks writes in archived workspaces", async () => {
    const { ownerToken, workspace } = await setupWorkspaceWithMembers();
    await request(app)
      .patch(`/api/v1/workspaces/${workspace.id}`)
      .set(bearer(ownerToken))
      .send({ status: "ARCHIVED" });

    const create = await request(app)
      .post(`/api/v1/workspaces/${workspace.id}/milestones`)
      .set(bearer(ownerToken))
      .send({ title: "Blocked" });
    expect(create.status).toBe(409);
    expect(create.body.code).toBe("WORKSPACE_ARCHIVED");
  });
});

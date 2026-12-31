import type { Milestone, Task } from "../../generated/prisma/client.js";
import { prisma } from "../../lib/prisma.js";
import { ConflictError, ForbiddenError, NotFoundError } from "../../lib/errors.js";
import {
  assertWorkspaceAccess,
  assertWorkspaceEditor,
  createNotification,
  recordAudit,
  recordWorkspaceActivity,
} from "../../lib/access.js";
import {
  paginationArgs,
  toPagination,
  type PaginationDto,
} from "../../lib/pagination.js";
import type {
  CreateMilestoneInput,
  CreateTaskInput,
  ListMilestonesQuery,
  UpdateMilestoneInput,
  UpdateTaskInput,
} from "./schemas.js";

export type TaskDto = {
  id: string;
  milestoneId: string;
  title: string;
  description: string | null;
  status: string;
  dueAt: string | null;
  isOverdue: boolean;
  assignedToUserId: string | null;
  assignedOrganisationId: string | null;
  completedAt: string | null;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
};

export type MilestoneDto = {
  id: string;
  workspaceId: string;
  title: string;
  description: string | null;
  dueAt: string | null;
  status: string;
  completedAt: string | null;
  createdByUserId: string;
  createdAt: string;
  updatedAt: string;
  tasks: TaskDto[];
};

export function toTaskDto(task: Task): TaskDto {
  const terminal = task.status === "DONE" || task.status === "CANCELLED";
  return {
    id: task.id,
    milestoneId: task.milestoneId,
    title: task.title,
    description: task.description,
    status: task.status,
    dueAt: task.dueAt ? task.dueAt.toISOString() : null,
    isOverdue: Boolean(task.dueAt && task.dueAt < new Date() && !terminal),
    assignedToUserId: task.assignedToUserId,
    assignedOrganisationId: task.assignedOrganisationId,
    completedAt: task.completedAt ? task.completedAt.toISOString() : null,
    createdByUserId: task.createdByUserId,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
  };
}

export function toMilestoneDto(milestone: Milestone & { tasks: Task[] }): MilestoneDto {
  return {
    id: milestone.id,
    workspaceId: milestone.workspaceId,
    title: milestone.title,
    description: milestone.description,
    dueAt: milestone.dueAt ? milestone.dueAt.toISOString() : null,
    status: milestone.status,
    completedAt: milestone.completedAt ? milestone.completedAt.toISOString() : null,
    createdByUserId: milestone.createdByUserId,
    createdAt: milestone.createdAt.toISOString(),
    updatedAt: milestone.updatedAt.toISOString(),
    tasks: milestone.tasks.map(toTaskDto),
  };
}

async function assertActiveWorkspaceEditor(userId: string, workspaceId: string) {
  const membership = await assertWorkspaceEditor(userId, workspaceId);
  if (membership.workspace.status !== "ACTIVE") {
    throw new ConflictError("Workspace is archived and read-only", "WORKSPACE_ARCHIVED");
  }
  return membership;
}

async function validateTaskAssignment(
  workspaceId: string,
  input: { assignedToUserId?: string | null; assignedOrganisationId?: string | null },
): Promise<void> {
  if (input.assignedToUserId) {
    const member = await prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId: input.assignedToUserId } },
    });
    if (!member) {
      throw new ForbiddenError("Assigned user must be a workspace member");
    }
  }
  if (input.assignedOrganisationId) {
    const workspace = await prisma.workspace.findUnique({
      where: { id: workspaceId },
      include: { partnership: true },
    });
    if (!workspace) throw new NotFoundError("Workspace not found");
    const allowedOrgIds = [
      workspace.partnership.ownerOrganisationId,
      ...(workspace.partnership.partnerOrganisationId ? [workspace.partnership.partnerOrganisationId] : []),
    ];
    if (!allowedOrgIds.includes(input.assignedOrganisationId)) {
      throw new ForbiddenError("Assigned organisation must be a participating organisation");
    }
  }
}

export async function createMilestone(
  userId: string,
  workspaceId: string,
  input: CreateMilestoneInput,
): Promise<MilestoneDto> {
  await assertActiveWorkspaceEditor(userId, workspaceId);
  const milestone = await prisma.$transaction(async (tx) => {
    const created = await tx.milestone.create({
      data: {
        workspaceId,
        title: input.title,
        description: input.description,
        dueAt: input.dueAt ?? null,
        createdByUserId: userId,
      },
      include: { tasks: true },
    });
    await recordWorkspaceActivity(tx, {
      workspaceId,
      actorUserId: userId,
      action: "MILESTONE_CREATED",
      entityType: "Milestone",
      entityId: created.id,
      metadata: { title: created.title },
    });
    await recordAudit(tx, {
      actorUserId: userId,
      action: "MILESTONE_CREATED",
      entityType: "Milestone",
      entityId: created.id,
      metadata: { workspaceId },
    });
    return created;
  });
  return toMilestoneDto(milestone);
}

export async function listMilestones(
  userId: string,
  workspaceId: string,
  query: ListMilestonesQuery,
): Promise<{ items: MilestoneDto[]; pagination: PaginationDto }> {
  await assertWorkspaceAccess(userId, workspaceId);
  const where = {
    workspaceId,
    ...(query.status ? { status: query.status } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.milestone.findMany({
      where,
      include: { tasks: { orderBy: { createdAt: "asc" } } },
      orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
      ...paginationArgs(query),
    }),
    prisma.milestone.count({ where }),
  ]);
  return {
    items: items.map(toMilestoneDto),
    pagination: toPagination(query.page, query.limit, total),
  };
}

export async function updateMilestone(
  userId: string,
  milestoneId: string,
  input: UpdateMilestoneInput,
): Promise<MilestoneDto> {
  const milestone = await prisma.milestone.findUnique({ where: { id: milestoneId } });
  if (!milestone) throw new NotFoundError("Milestone not found");
  await assertActiveWorkspaceEditor(userId, milestone.workspaceId);

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.milestone.update({
      where: { id: milestoneId },
      data: {
        title: input.title,
        description: input.description,
        dueAt: input.dueAt,
        status: input.status,
        completedAt:
          input.status === undefined
            ? undefined
            : input.status === "COMPLETED"
              ? (milestone.completedAt ?? new Date())
              : null,
      },
      include: { tasks: { orderBy: { createdAt: "asc" } } },
    });
    await recordWorkspaceActivity(tx, {
      workspaceId: milestone.workspaceId,
      actorUserId: userId,
      action: input.status === "COMPLETED" ? "MILESTONE_COMPLETED" : "MILESTONE_UPDATED",
      entityType: "Milestone",
      entityId: milestoneId,
      metadata: { fields: Object.keys(input), status: result.status },
    });
    await recordAudit(tx, {
      actorUserId: userId,
      action: "MILESTONE_UPDATED",
      entityType: "Milestone",
      entityId: milestoneId,
      metadata: { fields: Object.keys(input) },
    });
    return result;
  });
  return toMilestoneDto(updated);
}

export async function createTask(
  userId: string,
  milestoneId: string,
  input: CreateTaskInput,
): Promise<TaskDto> {
  const milestone = await prisma.milestone.findUnique({ where: { id: milestoneId } });
  if (!milestone) throw new NotFoundError("Milestone not found");
  await assertActiveWorkspaceEditor(userId, milestone.workspaceId);
  await validateTaskAssignment(milestone.workspaceId, input);

  const task = await prisma.$transaction(async (tx) => {
    const created = await tx.task.create({
      data: {
        milestoneId,
        title: input.title,
        description: input.description,
        dueAt: input.dueAt ?? null,
        assignedToUserId: input.assignedToUserId ?? null,
        assignedOrganisationId: input.assignedOrganisationId ?? null,
        createdByUserId: userId,
      },
    });
    if (input.assignedToUserId && input.assignedToUserId !== userId) {
      await createNotification(tx, {
        userId: input.assignedToUserId,
        type: "TASK_ASSIGNED",
        title: "Task assigned",
        message: `You have been assigned a task: ${created.title}`,
        data: { taskId: created.id, milestoneId, workspaceId: milestone.workspaceId },
      });
    }
    await recordWorkspaceActivity(tx, {
      workspaceId: milestone.workspaceId,
      actorUserId: userId,
      action: "TASK_CREATED",
      entityType: "Task",
      entityId: created.id,
      metadata: { milestoneId, title: created.title },
    });
    await recordAudit(tx, {
      actorUserId: userId,
      action: "TASK_CREATED",
      entityType: "Task",
      entityId: created.id,
      metadata: { workspaceId: milestone.workspaceId, milestoneId },
    });
    return created;
  });
  return toTaskDto(task);
}

export async function updateTask(
  userId: string,
  taskId: string,
  input: UpdateTaskInput,
): Promise<TaskDto> {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    include: { milestone: true },
  });
  if (!task) throw new NotFoundError("Task not found");

  const membership = await assertWorkspaceAccess(userId, task.milestone.workspaceId);
  if (membership.workspace.status !== "ACTIVE") {
    throw new ConflictError("Workspace is archived and read-only", "WORKSPACE_ARCHIVED");
  }
  const isEditor = ["OWNER", "ADMIN", "MEMBER"].includes(membership.role);
  const isAssignee = task.assignedToUserId === userId;
  if (!isEditor && !isAssignee) {
    throw new ForbiddenError("Only workspace editors or the task assignee can modify this task");
  }
  if (
    !isEditor &&
    (input.assignedToUserId !== undefined ||
      input.assignedOrganisationId !== undefined ||
      input.title !== undefined ||
      input.description !== undefined ||
      input.dueAt !== undefined)
  ) {
    throw new ForbiddenError("Assignees can only update task status");
  }

  await validateTaskAssignment(task.milestone.workspaceId, input);

  const updated = await prisma.$transaction(async (tx) => {
    const result = await tx.task.update({
      where: { id: taskId },
      data: {
        title: input.title,
        description: input.description,
        dueAt: input.dueAt,
        status: input.status,
        assignedToUserId: input.assignedToUserId,
        assignedOrganisationId: input.assignedOrganisationId,
        completedAt:
          input.status === undefined
            ? undefined
            : input.status === "DONE"
              ? (task.completedAt ?? new Date())
              : null,
      },
    });
    if (
      input.assignedToUserId &&
      input.assignedToUserId !== task.assignedToUserId &&
      input.assignedToUserId !== userId
    ) {
      await createNotification(tx, {
        userId: input.assignedToUserId,
        type: "TASK_ASSIGNED",
        title: "Task assigned",
        message: `You have been assigned a task: ${result.title}`,
        data: { taskId: result.id, milestoneId: task.milestoneId, workspaceId: task.milestone.workspaceId },
      });
    }
    await recordWorkspaceActivity(tx, {
      workspaceId: task.milestone.workspaceId,
      actorUserId: userId,
      action: input.status === "DONE" ? "TASK_COMPLETED" : "TASK_UPDATED",
      entityType: "Task",
      entityId: taskId,
      metadata: { fields: Object.keys(input), status: result.status },
    });
    await recordAudit(tx, {
      actorUserId: userId,
      action: "TASK_UPDATED",
      entityType: "Task",
      entityId: taskId,
      metadata: { fields: Object.keys(input) },
    });
    return result;
  });
  return toTaskDto(updated);
}

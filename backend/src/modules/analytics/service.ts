import { prisma } from "../../lib/prisma.js";
import { assertOrganisationMember, assertWorkspaceAccess } from "../../lib/access.js";
import { activePartnershipStages } from "./constants.js";

function rate(completed: number, total: number): number {
  if (total === 0) return 0;
  return Math.round((completed / total) * 10000) / 100;
}

function countByStatus<T extends string>(rows: Array<{ status: T; _count: { _all: number } }>) {
  return Object.fromEntries(rows.map((row) => [row.status, row._count._all])) as Record<string, number>;
}

async function partnershipMetricsForOrganisation(organisationId: string) {
  const partnerships = await prisma.partnership.findMany({
    where: {
      OR: [{ ownerOrganisationId: organisationId }, { partnerOrganisationId: organisationId }],
    },
    select: { id: true, stage: true },
  });
  const byStage: Record<string, number> = {};
  for (const partnership of partnerships) {
    byStage[partnership.stage] = (byStage[partnership.stage] ?? 0) + 1;
  }
  const active = partnerships.filter((p) => activePartnershipStages.has(p.stage)).length;
  return { partnerships, byStage, active };
}

export async function getOrganisationOverview(userId: string, organisationId: string) {
  await assertOrganisationMember(userId, organisationId);
  const { partnerships, byStage, active } = await partnershipMetricsForOrganisation(organisationId);
  const partnershipIds = partnerships.map((partnership) => partnership.id);
  const now = new Date();
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const scope = {
    OR: [
      { organisationId },
      ...(partnershipIds.length > 0 ? [{ partnershipId: { in: partnershipIds } }] : []),
    ],
  };

  const [
    outreachTotal,
    outreachLast30,
    outreachByTypeRows,
    followUpTotal,
    followUpPending,
    followUpCompleted,
    followUpOverdue,
  ] = await Promise.all([
    prisma.outreachActivity.count({ where: scope }),
    prisma.outreachActivity.count({ where: { AND: [scope, { occurredAt: { gte: thirtyDaysAgo } }] } }),
    prisma.outreachActivity.groupBy({ by: ["type"], where: scope, _count: { _all: true } }),
    prisma.followUp.count({ where: scope }),
    prisma.followUp.count({ where: { AND: [scope, { status: "PENDING" }] } }),
    prisma.followUp.count({ where: { AND: [scope, { status: "COMPLETED" }] } }),
    prisma.followUp.count({
      where: { AND: [scope, { status: "PENDING", dueAt: { lt: now } }] },
    }),
  ]);

  return {
    organisationId,
    generatedAt: now.toISOString(),
    partnerships: {
      total: partnerships.length,
      active,
      byStage,
    },
    outreach: {
      total: outreachTotal,
      last30Days: outreachLast30,
      byType: Object.fromEntries(outreachByTypeRows.map((row) => [row.type, row._count._all])),
    },
    followUps: {
      total: followUpTotal,
      pending: followUpPending,
      completed: followUpCompleted,
      overdue: followUpOverdue,
    },
  };
}

export async function getPartnershipAnalytics(userId: string, organisationId: string) {
  await assertOrganisationMember(userId, organisationId);
  const { partnerships, byStage, active } = await partnershipMetricsForOrganisation(organisationId);
  const partnershipIds = partnerships.map((partnership) => partnership.id);
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const transitionsLast30Days =
    partnershipIds.length === 0
      ? 0
      : await prisma.partnershipStageHistory.count({
          where: { partnershipId: { in: partnershipIds }, createdAt: { gte: thirtyDaysAgo } },
        });

  const total = partnerships.length;
  const agreed = byStage.AGREED ?? 0;
  const closedLost = byStage.CLOSED_LOST ?? 0;
  const archived = byStage.ARCHIVED ?? 0;

  return {
    organisationId,
    generatedAt: new Date().toISOString(),
    total,
    active,
    byStage,
    agreed,
    closedLost,
    archived,
    agreedRate: rate(agreed, total),
    transitionsLast30Days,
  };
}

export async function getWorkspaceAnalytics(userId: string, workspaceId: string) {
  const membership = await assertWorkspaceAccess(userId, workspaceId);
  const now = new Date();

  const [
    milestoneRows,
    taskRows,
    overdueTasks,
    documentCount,
    decisionRows,
    memberCount,
    pendingInvitations,
  ] = await Promise.all([
    prisma.milestone.groupBy({ by: ["status"], where: { workspaceId }, _count: { _all: true } }),
    prisma.task.groupBy({
      by: ["status"],
      where: { milestone: { workspaceId } },
      _count: { _all: true },
    }),
    prisma.task.count({
      where: {
        milestone: { workspaceId },
        dueAt: { lt: now },
        status: { notIn: ["DONE", "CANCELLED"] },
      },
    }),
    prisma.workspaceDocument.count({ where: { workspaceId } }),
    prisma.workspaceDecision.groupBy({ by: ["status"], where: { workspaceId }, _count: { _all: true } }),
    prisma.workspaceMember.count({ where: { workspaceId } }),
    prisma.workspaceInvitation.count({ where: { workspaceId, status: "PENDING", expiresAt: { gt: now } } }),
  ]);

  const milestones = countByStatus(milestoneRows);
  const tasks = countByStatus(taskRows);
  const decisions = countByStatus(decisionRows);
  const totalMilestones = milestoneRows.reduce((sum, row) => sum + row._count._all, 0);
  const completedMilestones = milestones.COMPLETED ?? 0;
  const totalTasks = taskRows.reduce((sum, row) => sum + row._count._all, 0);
  const completedTasks = tasks.DONE ?? 0;

  return {
    workspaceId,
    workspaceStatus: membership.workspace.status,
    generatedAt: now.toISOString(),
    members: memberCount,
    pendingInvitations,
    milestones: {
      total: totalMilestones,
      byStatus: milestones,
      completed: completedMilestones,
      completionRate: rate(completedMilestones, totalMilestones),
    },
    tasks: {
      total: totalTasks,
      byStatus: tasks,
      completed: completedTasks,
      overdue: overdueTasks,
      completionRate: rate(completedTasks, totalTasks),
    },
    documents: { total: documentCount },
    decisions: { total: decisionRows.reduce((sum, row) => sum + row._count._all, 0), byStatus: decisions },
  };
}

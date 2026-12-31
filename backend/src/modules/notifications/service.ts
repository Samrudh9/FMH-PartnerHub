import { prisma } from "../../lib/prisma.js";
import { NotFoundError } from "../../lib/errors.js";
import { paginationArgs, toPagination, type PaginationDto, type PaginationInput } from "../../lib/pagination.js";

export type NotificationDto = {
  id: string;
  type: string;
  title: string;
  message: string;
  data: unknown;
  readAt: string | null;
  createdAt: string;
};

function toDto(notification: {
  id: string;
  type: string;
  title: string;
  message: string;
  data: unknown;
  readAt: Date | null;
  createdAt: Date;
}): NotificationDto {
  return {
    id: notification.id,
    type: notification.type,
    title: notification.title,
    message: notification.message,
    data: notification.data,
    readAt: notification.readAt ? notification.readAt.toISOString() : null,
    createdAt: notification.createdAt.toISOString(),
  };
}

export async function listNotifications(
  userId: string,
  filters: { unreadOnly: boolean },
  pagination: PaginationInput,
): Promise<{ items: NotificationDto[]; pagination: PaginationDto; unreadCount: number }> {
  const where = {
    userId,
    ...(filters.unreadOnly ? { readAt: null } : {}),
  };
  const [items, total, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      ...paginationArgs(pagination),
    }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId, readAt: null } }),
  ]);
  return {
    items: items.map(toDto),
    pagination: toPagination(pagination.page, pagination.limit, total),
    unreadCount,
  };
}

export async function markNotificationRead(userId: string, notificationId: string): Promise<NotificationDto> {
  const notification = await prisma.notification.findFirst({
    where: { id: notificationId, userId },
  });
  if (!notification) throw new NotFoundError("Notification not found");
  if (notification.readAt) return toDto(notification);
  const updated = await prisma.notification.update({
    where: { id: notification.id },
    data: { readAt: new Date() },
  });
  return toDto(updated);
}

export async function markAllNotificationsRead(userId: string): Promise<{ updated: number }> {
  const result = await prisma.notification.updateMany({
    where: { userId, readAt: null },
    data: { readAt: new Date() },
  });
  return { updated: result.count };
}

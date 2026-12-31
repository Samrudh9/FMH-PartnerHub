import type { Response } from "express";

export function sendSuccess<T>(res: Response, status: number, message: string, data: T): void {
  res.status(status).json({ success: true, message, data });
}

export function sendError(
  res: Response,
  status: number,
  code: string,
  message: string,
  details?: unknown,
): void {
  const body: Record<string, unknown> = { success: false, code, message };
  if (details !== undefined) body.details = details;
  res.status(status).json(body);
}

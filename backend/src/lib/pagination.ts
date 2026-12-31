import { z } from "zod";

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export type PaginationInput = z.infer<typeof paginationSchema>;

export type PaginationDto = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export function toPagination(page: number, limit: number, total: number): PaginationDto {
  return { page, limit, total, totalPages: Math.ceil(total / limit) };
}

export function paginationArgs(pagination: PaginationInput) {
  return {
    skip: (pagination.page - 1) * pagination.limit,
    take: pagination.limit,
  };
}

export const isoDateSchema = z
  .string()
  .datetime({ offset: true })
  .transform((value) => new Date(value));

export const uuidSchema = z.string().uuid();

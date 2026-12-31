import { prisma } from "../../lib/prisma.js";
import { NotFoundError } from "../../lib/errors.js";
import { toUserDto, type UserDto } from "./dto.js";
import type { UpdateMeInput } from "./schemas.js";

export async function getCurrentUser(userId: string): Promise<UserDto> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new NotFoundError("User not found");
  return toUserDto(user);
}

export async function updateCurrentUser(userId: string, input: UpdateMeInput): Promise<UserDto> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new NotFoundError("User not found");
  const updated = await prisma.user.update({
    where: { id: userId },
    data: { name: input.name },
  });
  return toUserDto(updated);
}

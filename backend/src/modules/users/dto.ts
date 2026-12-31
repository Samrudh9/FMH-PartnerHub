import type { User } from "../../generated/prisma/client.js";

export type UserDto = {
  id: string;
  email: string;
  name: string;
  createdAt: string;
  updatedAt: string;
};

export function toUserDto(user: User): UserDto {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';

const publicSelect = {
  id: true,
  email: true,
  role: true,
  createdAt: true,
} as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  findByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  findByPublicId(id: string) {
    return this.prisma.user.findUnique({ where: { id }, select: publicSelect });
  }

  create(data: { email: string; passwordHash: string }) {
    return this.prisma.user.create({ data });
  }
}

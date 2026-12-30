import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';

import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { DEFAULT_CATEGORIES } from '../categories/default-categories';
import {
  REGISTRATION_CLOSED_MESSAGE,
  registrationConfig,
  canManageInvites,
  INVALID_INVITE_MESSAGE,
  inviteHash,
} from './registration';

@Injectable()
export class AuthService {
  constructor(private readonly prisma: PrismaService) {}

  async register(username: string, password: string, inviteCode?: string) {
    const config = registrationConfig();
    if (!config.registrationEnabled) {
      throw new ForbiddenException(REGISTRATION_CLOSED_MESSAGE);
    }
    const codeHash = config.inviteRequired
      ? inviteHash(inviteCode ?? '')
      : null;
    if (codeHash) {
      const valid = await this.prisma.invite.findFirst({
        where: { codeHash, expiresAt: { gt: new Date() } },
        select: { id: true },
      });
      if (!valid) throw new ForbiddenException(INVALID_INVITE_MESSAGE);
    }
    const existing = await this.prisma.user.findUnique({ where: { username } });
    if (existing) {
      throw new ConflictException('Username already taken');
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const createUser = {
      data: {
        username,
        passwordHash,
        categories: {
          create: DEFAULT_CATEGORIES.map((c) => ({
            name: c.name,
            isDefault: true,
            isActive: true,
            isFixed: c.isFixed,
            keywords: c.keywords,
          })),
        },
      },
      select: {
        id: true,
        tokenVersion: true,
      },
    } as const;
    // Claim the code and create the account atomically. Concurrent attempts
    // cannot reuse a code, and a failed insert leaves the invitation intact.
    const user = codeHash
      ? await this.prisma.$transaction(async (tx) => {
          const claimed = await tx.invite.deleteMany({
            where: { codeHash, expiresAt: { gt: new Date() } },
          });
          if (claimed.count !== 1)
            throw new ForbiddenException(INVALID_INVITE_MESSAGE);
          return tx.user.create(createUser);
        })
      : await this.prisma.user.create(createUser);
    return { id: user.id, tokenVersion: user.tokenVersion };
  }

  async login(username: string, password: string) {
    const user = await this.prisma.user.findUnique({
      where: { username },
      select: {
        id: true,
        passwordHash: true,
        tokenVersion: true,
      },
    });
    if (!user) {
      throw new UnauthorizedException('Invalid username or password');
    }
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid username or password');
    }
    return { id: user.id, tokenVersion: user.tokenVersion };
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, username: true, monthlyIncome: true },
    });
    if (!user) {
      throw new UnauthorizedException();
    }
    return {
      id: user.id,
      ...(canManageInvites(user.id) && { canManageInvites: true }),
      username: user.username,
      monthlyIncome:
        user.monthlyIncome != null ? Number(user.monthlyIncome) : null,
    };
  }

  async confirmPassword(userId: string, currentPassword: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true, tokenVersion: true },
    });
    if (!user) {
      throw new UnauthorizedException();
    }
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Current password is incorrect');
    }
    return user.tokenVersion;
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
  ) {
    const tokenVersion = await this.confirmPassword(userId, currentPassword);
    const passwordHash = await bcrypt.hash(newPassword, 10);
    // Bumping the version invalidates every existing session; hand this one a fresh token.
    return this.prisma.user.update({
      where: { id: userId, tokenVersion },
      data: {
        passwordHash,
        sessions: { deleteMany: {} },
        tokenVersion: { increment: 1 },
      },
      select: { id: true, tokenVersion: true },
    });
  }

  async updateMe(userId: string, dto: { monthlyIncome?: number }) {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.monthlyIncome !== undefined && {
          monthlyIncome: dto.monthlyIncome,
        }),
      },
      select: { id: true, username: true, monthlyIncome: true },
    });
    return {
      id: user.id,
      ...(canManageInvites(user.id) && { canManageInvites: true }),
      username: user.username,
      monthlyIncome:
        user.monthlyIncome != null ? Number(user.monthlyIncome) : null,
    };
  }
}

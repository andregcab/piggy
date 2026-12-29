import {
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Header,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { CurrentUser } from './current-user.decorator';
import { JwtAuthGuard } from './jwt-auth.guard';
import { canManageInvites, inviteHash } from './registration';
import type { UserPayload } from './types/user-payload';

const DAY = 24 * 60 * 60_000;

function requireOwner(user: UserPayload) {
  if (!canManageInvites(user.id)) throw new ForbiddenException();
}

@Controller('invites')
@UseGuards(JwtAuthGuard)
export class InvitesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  async list(@CurrentUser() user: UserPayload) {
    requireOwner(user);
    return this.prisma.invite.findMany({
      where: { expiresAt: { gt: new Date() } },
      select: { id: true, expiresAt: true },
      orderBy: { expiresAt: 'desc' },
    });
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  async issue(@CurrentUser() user: UserPayload) {
    requireOwner(user);
    const code = randomBytes(16).toString('base64url');
    await this.prisma.invite.deleteMany({
      where: { expiresAt: { lte: new Date() } },
    });
    const invite = await this.prisma.invite.create({
      data: {
        codeHash: inviteHash(code),
        expiresAt: new Date(Date.now() + DAY),
      },
      select: { id: true, expiresAt: true },
    });
    return { ...invite, code };
  }

  @Delete(':id')
  async revoke(@CurrentUser() user: UserPayload, @Param('id') id: string) {
    requireOwner(user);
    await this.prisma.invite.deleteMany({ where: { id } });
  }
}

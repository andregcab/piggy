import type { Request, Response } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import {
  SessionGuard,
  Sessions,
  clearSession,
  sessionHash,
} from './session.guard';
import {
  Delete,
  Req,
  Res,
  Param,
  Body,
  Controller,
  Get,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { AuthService } from './auth.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { UpdateMeDto } from './dto/update-me.dto';
import { CurrentUser } from './current-user.decorator';
import { registrationConfig } from './registration';

import type { UserPayload } from './types/user-payload';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly sessions: Sessions,
    private readonly prisma: PrismaService,
  ) {}

  /** Public settings the sign-in pages need before anyone is logged in. */
  @Get('config')
  config() {
    return registrationConfig();
  }

  @Post('register')
  @UseGuards(ThrottlerGuard)
  @Throttle({ auth: { limit: 5, ttl: 60 * 60_000 } })
  async register(
    @Body() dto: RegisterDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const identity = await this.authService.register(
      dto.username,
      dto.password,
      dto.inviteCode,
    );
    await this.sessions.issue(res, identity);
    return { user: await this.authService.me(identity.id) };
  }

  @Post('login')
  @UseGuards(ThrottlerGuard)
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const identity = await this.authService.login(dto.username, dto.password);
    await this.sessions.issue(res, identity);
    return { user: await this.authService.me(identity.id) };
  }

  @Get('me')
  @UseGuards(SessionGuard)
  async me(@CurrentUser() user: UserPayload) {
    return this.authService.me(user.id);
  }

  @Patch('me')
  @UseGuards(SessionGuard)
  async updateMe(@CurrentUser() user: UserPayload, @Body() dto: UpdateMeDto) {
    return this.authService.updateMe(user.id, dto);
  }

  @Patch('me/password')
  @UseGuards(SessionGuard, ThrottlerGuard)
  async changePassword(
    @CurrentUser() user: UserPayload,
    @Body() dto: ChangePasswordDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const identity = await this.authService.changePassword(
      user.id,
      dto.currentPassword,
      dto.newPassword,
    );

    await this.sessions.issue(res, identity);
  }

  @Post('logout')
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.prisma.session.deleteMany({
      where: { tokenHash: sessionHash(req) },
    });
    clearSession(res);
  }

  @Get('sessions')
  @UseGuards(SessionGuard)
  async list(@CurrentUser() user: UserPayload) {
    const rows = await this.prisma.session.findMany({
      where: { userId: user.id, expiresAt: { gt: new Date() } },
      select: { id: true, createdAt: true, device: true, expiresAt: true },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((row) => ({ ...row, current: row.id === user.sessionId }));
  }

  @Delete('sessions/:id')
  @UseGuards(SessionGuard)
  async revoke(@CurrentUser() user: UserPayload, @Param('id') id: string) {
    if (id !== user.sessionId)
      await this.prisma.session.deleteMany({ where: { userId: user.id, id } });
  }
}

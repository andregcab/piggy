import {
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { parse } from 'cookie';
import type { Request, Response } from 'express';
import { PrismaService } from '../prisma/prisma.service';

export const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
} as const;
export const prefix = cookieOptions.secure ? '__Host-piggy-' : 'piggy-';
const name = prefix + 'session';
const lifetime = 7 * 86400000;

function digest(value: string) {
  return createHash('sha256').update(value).digest('hex');
}

function deviceLabel(req: Request) {
  const agent = req.get('user-agent') ?? '';
  const platform = /iPad|iPhone|Macintosh/.test(agent)
    ? 'Apple device'
    : /Android|Windows|Linux/.exec(agent)?.[0];
  const browser = /Edg/.test(agent)
    ? 'Edge'
    : /Chrome|CriOS/.test(agent)
      ? 'Chrome'
      : /Firefox|FxiOS/.test(agent)
        ? 'Firefox'
        : /Safari/.test(agent)
          ? 'Safari'
          : 'Browser';
  return platform ? browser + ' on ' + platform : browser;
}

export function sessionHash(req: Request) {
  return digest(parse(req.headers.cookie ?? '')[name] ?? '');
}

export function clearSession(res: Response) {
  res.clearCookie(name, cookieOptions);
}

@Injectable()
export class Sessions {
  constructor(private readonly prisma: PrismaService) {}

  async issue(res: Response, user: { id: string; tokenVersion: number }) {
    const token = randomBytes(32).toString('base64url');
    await this.prisma.$transaction([
      this.prisma.session.deleteMany({
        where: {
          OR: [
            { expiresAt: { lte: new Date() } },
            { tokenHash: sessionHash(res.req) },
          ],
        },
      }),
      this.prisma.session.create({
        data: {
          tokenHash: digest(token),
          userId: user.id,
          tokenVersion: user.tokenVersion,
          expiresAt: new Date(Date.now() + lifetime),
          device: deviceLabel(res.req),
        },
      }),
    ]);
    res.cookie(name, token, { ...cookieOptions, maxAge: lifetime });
  }
}

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}
  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<Request>();
    if (!req.headers.cookie) throw new UnauthorizedException();
    const session = await this.prisma.session.findUnique({
      where: { tokenHash: sessionHash(req) },
      include: {
        user: { select: { id: true, username: true, tokenVersion: true } },
      },
    });
    if (
      !session ||
      session.expiresAt <= new Date() ||
      session.tokenVersion !== session.user.tokenVersion
    )
      throw new UnauthorizedException();
    Object.assign(req, {
      user: {
        id: session.user.id,
        username: session.user.username,
        sessionId: session.id,
      },
    });
    return true;
  }
}

import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../prisma/prisma.service';

/** `tv` = User.tokenVersion at issue time; absent on tokens issued before versioning (treated as 0). */
export type JwtPayload = { sub: string; tv?: number };

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET ?? 'dev-secret-change-in-production',
    });
  }

  async validate(payload: JwtPayload) {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, username: true, tokenVersion: true },
    });
    if (!user || (payload.tv ?? 0) !== user.tokenVersion) {
      throw new UnauthorizedException();
    }
    return { id: user.id, username: user.username };
  }
}

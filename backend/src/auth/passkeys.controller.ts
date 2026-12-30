import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  Post,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { IsObject, IsString } from 'class-validator';
import { parse } from 'cookie';
import { randomBytes } from 'node:crypto';
import type { Response } from 'express';
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
  type AuthenticationResponseJSON,
  type RegistrationResponseJSON,
} from '@simplewebauthn/server';
import { PrismaService } from '../prisma/prisma.service';
import { appOrigins } from '../app.setup';
import { AuthService } from './auth.service';
import { CurrentUser } from './current-user.decorator';
import { Sessions, SessionGuard, cookieOptions, prefix } from './session.guard';
import type { UserPayload } from './types/user-payload';

class Password {
  @IsString() password: string;
}
class Attestation {
  @IsObject() response: RegistrationResponseJSON;
}
class Assertion {
  @IsObject() response: AuthenticationResponseJSON;
}
const challengeCookie = prefix + 'challenge';
const lifetime = 300000;
const failed = () =>
  new UnauthorizedException('Passkey verification failed. Try again.');

function relyingParty(res: Response) {
  const expectedOrigin = res.req.headers.origin;
  if (!expectedOrigin || !appOrigins().includes(expectedOrigin))
    throw new ForbiddenException();
  return {
    expectedOrigin,
    expectedRPID: new URL(expectedOrigin).hostname,
    requireUserVerification: true,
  };
}

@Controller('auth/passkeys')
export class PasskeysController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly sessions: Sessions,
  ) {}

  private async start(
    res: Response,
    challenge: string,
    sessionId: string | null,
  ) {
    const id = randomBytes(32).toString('base64url');
    await this.prisma.passkeyChallenge.deleteMany({
      where: { expiresAt: { lte: new Date() } },
    });
    await this.prisma.passkeyChallenge.create({
      data: {
        id,
        sessionId,
        challenge,
        expiresAt: new Date(Date.now() + lifetime),
      },
    });
    res.cookie(challengeCookie, id, {
      ...cookieOptions,
      maxAge: lifetime,
      sameSite: 'strict',
    });
  }

  private async consume(res: Response, sessionId: string | null) {
    const id = parse(res.req.headers.cookie ?? '')[challengeCookie];
    if (!id) throw failed();
    res.clearCookie(challengeCookie, cookieOptions);
    const entry = await this.prisma.passkeyChallenge.findUnique({
      where: { id },
    });
    if (!entry || entry.sessionId !== sessionId) throw failed();
    const consumed = await this.prisma.passkeyChallenge.deleteMany({
      where: { id, expiresAt: { gt: new Date() } },
    });
    if (consumed.count !== 1) throw failed();
    return entry.challenge;
  }

  @Get()
  @UseGuards(SessionGuard)
  list(@CurrentUser() user: UserPayload) {
    return this.prisma.passkey.findMany({
      where: { userId: user.id },
      select: { id: true, createdAt: true, lastUsedAt: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Delete(':id')
  @UseGuards(SessionGuard, ThrottlerGuard)
  async remove(
    @CurrentUser() user: UserPayload,
    @Param('id') id: string,
    @Body() body: Password,
  ) {
    await this.auth.confirmPassword(user.id, body.password);
    await this.prisma.passkey.deleteMany({ where: { id, userId: user.id } });
  }

  @Post('enroll/options')
  @UseGuards(SessionGuard, ThrottlerGuard)
  async enroll(
    @CurrentUser() user: UserPayload,
    @Body() body: Password,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { expectedRPID } = relyingParty(res);
    await this.auth.confirmPassword(user.id, body.password);
    const keys = await this.prisma.passkey.findMany({
      where: { userId: user.id },
      select: { credentialId: true },
    });
    const options = await generateRegistrationOptions({
      rpName: 'Piggy',
      rpID: expectedRPID,
      userName: user.username,
      userID: new TextEncoder().encode(user.id),
      excludeCredentials: keys.map((key) => ({ id: key.credentialId })),
      authenticatorSelection: {
        residentKey: 'required',
        userVerification: 'required',
      },
      attestationType: 'none',
    });
    await this.start(res, options.challenge, user.sessionId);
    return options;
  }

  @Post('enroll/verify')
  @UseGuards(SessionGuard, ThrottlerGuard)
  async save(
    @CurrentUser() user: UserPayload,
    @Body() body: Attestation,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await verifyRegistrationResponse({
      ...relyingParty(res),
      response: body.response,
      expectedChallenge: await this.consume(res, user.sessionId),
    }).catch(() => {
      throw failed();
    });
    if (!result.verified) throw failed();
    const { credential } = result.registrationInfo;
    const created = await this.prisma.passkey.createMany({
      data: [
        {
          userId: user.id,
          credentialId: credential.id,
          publicKey: Buffer.from(credential.publicKey),
          counter: credential.counter,
        },
      ],
      skipDuplicates: true,
    });
    if (!created.count) throw failed();
  }

  @Post('login/options')
  @UseGuards(ThrottlerGuard)
  async options(@Res({ passthrough: true }) res: Response) {
    const options = await generateAuthenticationOptions({
      rpID: relyingParty(res).expectedRPID,
      userVerification: 'required',
    });
    await this.start(res, options.challenge, null);
    return options;
  }

  @Post('login/verify')
  @UseGuards(ThrottlerGuard)
  async login(
    @Body() body: Assertion,
    @Res({ passthrough: true }) res: Response,
  ) {
    const expectedChallenge = await this.consume(res, null);
    const response = body.response;
    if (typeof response.id !== 'string') throw failed();
    const saved = await this.prisma.passkey.findUnique({
      where: { credentialId: response.id },
      include: { user: { select: { id: true, tokenVersion: true } } },
    });
    if (
      !saved ||
      response.response?.userHandle !==
        Buffer.from(saved.userId).toString('base64url')
    )
      throw failed();
    const result = await verifyAuthenticationResponse({
      ...relyingParty(res),
      response,
      expectedChallenge,
      credential: {
        id: saved.credentialId,
        publicKey: new Uint8Array(saved.publicKey),
        counter: Number(saved.counter),
      },
    }).catch(() => {
      throw failed();
    });
    if (!result.verified) throw failed();
    const updated = await this.prisma.passkey.updateMany({
      where: { id: saved.id, counter: saved.counter },
      data: {
        counter: result.authenticationInfo.newCounter,
        lastUsedAt: new Date(),
      },
    });
    if (!updated.count) throw failed();
    await this.sessions.issue(res, saved.user);
    return { user: await this.auth.me(saved.userId) };
  }
}

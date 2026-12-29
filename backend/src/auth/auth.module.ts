import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ThrottlerModule } from '@nestjs/throttler';
import { InvitesController } from './invites.controller';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';
import { clientIp } from './client-ip';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.register({
      secret: process.env.JWT_SECRET ?? 'dev-secret-change-in-production',
      signOptions: { expiresIn: '7d' },
    }),
    // Brute-force protection for login/register (applied per route in AuthController).
    ThrottlerModule.forRoot({
      throttlers: [{ name: 'auth', ttl: 60_000, limit: 10 }],
      getTracker: (req) => clientIp(req),
      // Escape hatch for tests (and emergencies); read per request.
      skipIf: () => process.env.AUTH_RATE_LIMIT === 'off',
      errorMessage: 'Too many attempts. Please wait a minute and try again.',
    }),
  ],
  controllers: [AuthController, InvitesController],
  providers: [AuthService, JwtStrategy],
  exports: [AuthService],
})
export class AuthModule {}

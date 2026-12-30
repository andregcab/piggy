import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';
import { InvitesController } from './invites.controller';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { Sessions } from './session.guard';
import { PasskeysController } from './passkeys.controller';
import { clientIp } from './client-ip';

@Module({
  imports: [
    // Brute-force protection for login/register (applied per route in AuthController).
    ThrottlerModule.forRoot({
      throttlers: [{ name: 'auth', ttl: 60_000, limit: 10 }],
      getTracker: (req) => clientIp(req),
      // Escape hatch for local tests only; read per request.
      skipIf: () =>
        process.env.NODE_ENV !== 'production' &&
        process.env.AUTH_RATE_LIMIT === 'off',
      errorMessage: 'Too many attempts. Please wait a minute and try again.',
    }),
  ],
  controllers: [AuthController, InvitesController, PasskeysController],
  providers: [AuthService, Sessions],
  exports: [AuthService, ThrottlerModule],
})
export class AuthModule {}

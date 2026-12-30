import { ThrottlerGuard, Throttle } from '@nestjs/throttler';
import { AuthModule } from '../auth/auth.module';
import {
  Controller,
  Get,
  Module,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { SessionGuard } from '../auth/session.guard';
import type { UserPayload } from '../auth/types/user-payload';
import { BankService } from './bank.service';
import { PlaidSandbox } from './plaid';

@Controller('bank-sandbox')
@UseGuards(SessionGuard)
class BankController {
  constructor(private readonly bank: BankService) {}

  @Get()
  view(@CurrentUser() user: UserPayload) {
    return this.bank.view(user);
  }

  @Post(':action')
  @UseGuards(ThrottlerGuard)
  @Throttle({ auth: { ttl: 60000, limit: 30 } })
  act(@CurrentUser() user: UserPayload, @Param('action') action: string) {
    return this.bank.act(user, action);
  }
}

@Module({
  imports: [AuthModule],
  controllers: [BankController],
  providers: [BankService, PlaidSandbox],
})
export class BankModule {}

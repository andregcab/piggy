import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RememberMerchantDto } from './dto/remember-merchant.dto';
import { MerchantRulesService } from './merchant-rules.service';

import type { UserPayload } from '../auth/types/user-payload';

@Controller('merchant-rules')
@UseGuards(JwtAuthGuard)
export class MerchantRulesController {
  constructor(private readonly merchantRules: MerchantRulesService) {}

  @Get()
  list(@CurrentUser() user: UserPayload) {
    return this.merchantRules.list(user.id);
  }

  @Post()
  remember(@CurrentUser() user: UserPayload, @Body() dto: RememberMerchantDto) {
    return this.merchantRules.remember(user.id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: UserPayload, @Param('id') id: string) {
    return this.merchantRules.remove(user.id, id);
  }
}

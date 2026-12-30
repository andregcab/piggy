import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Put,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator';
import { SessionGuard } from '../auth/session.guard';
import { CategoryBudgetService } from './category-budget.service';
import { UpsertBudgetDto } from './dto/upsert-budget.dto';

import type { UserPayload } from '../auth/types/user-payload';

@Controller('category-budgets')
@UseGuards(SessionGuard)
export class CategoryBudgetController {
  constructor(private readonly categoryBudgetService: CategoryBudgetService) {}

  @Get()
  findAll(@CurrentUser() user: UserPayload) {
    return this.categoryBudgetService.findAll(user.id);
  }

  @Put()
  upsert(@CurrentUser() user: UserPayload, @Body() dto: UpsertBudgetDto) {
    return this.categoryBudgetService.upsert(
      user.id,
      dto.categoryId,
      dto.amount,
    );
  }

  @Delete(':categoryId')
  remove(
    @CurrentUser() user: UserPayload,
    @Param('categoryId') categoryId: string,
  ) {
    return this.categoryBudgetService.remove(user.id, categoryId);
  }
}

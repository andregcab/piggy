import { CardMonthDto, SaveReconciliationDto } from './dto/card-month.dto';
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Patch,
  Param,
  Post,
  Put,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import { CurrentUser } from '../auth/current-user.decorator';
import { SessionGuard } from '../auth/session.guard';
import { TransactionsService } from './transactions.service';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';

import type { UserPayload } from '../auth/types/user-payload';

@Controller('transactions')
@UseGuards(SessionGuard)
export class TransactionsController {
  constructor(private readonly transactionsService: TransactionsService) {}

  @Post()
  create(@CurrentUser() user: UserPayload, @Body() dto: CreateTransactionDto) {
    return this.transactionsService.create(user.id, dto);
  }

  @Get()
  findAll(
    @CurrentUser() user: UserPayload,
    @Query('search') search?: string,
    @Query('accountId') accountId?: string,
    @Query('categoryId') categoryId?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
    @Query('minAmount') minAmount?: string,
    @Query('maxAmount') maxAmount?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('sortOrder') sortOrder?: 'asc' | 'desc',
  ) {
    return this.transactionsService.findAll(user.id, {
      search,
      accountId,
      categoryId,
      fromDate,
      toDate,
      minAmount,
      maxAmount,
      page: page ? parseInt(page, 10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
      sortOrder,
    });
  }

  @Get('card-activity')
  cardActivity(@CurrentUser() user: UserPayload, @Query() month: CardMonthDto) {
    return this.transactionsService.cardActivity(user.id, month);
  }

  @Put('card-activity')
  saveReconciliation(
    @CurrentUser() user: UserPayload,
    @Body() body: SaveReconciliationDto,
  ) {
    return this.transactionsService.saveReconciliation(user.id, body);
  }

  @Get('export')
  async exportCsv(
    @CurrentUser() user: UserPayload,
    @Res({ passthrough: true }) res: Response,
    @Query('search') search?: string,
    @Query('accountId') accountId?: string,
    @Query('categoryId') categoryId?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    const name =
      `transactions-${fromDate || 'all'}-${toDate || 'all'}.csv`.replace(
        /[^\w.-]/g,
        '_',
      );
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
    return this.transactionsService.exportCsv(user.id, {
      search,
      accountId,
      categoryId,
      fromDate,
      toDate,
    });
  }

  @Patch(':id')
  update(
    @CurrentUser() user: UserPayload,
    @Param('id') id: string,
    @Body() dto: UpdateTransactionDto,
  ) {
    return this.transactionsService.update(user.id, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: UserPayload, @Param('id') id: string) {
    return this.transactionsService.remove(user.id, id);
  }

  @Post('bulk-delete')
  bulkDelete(
    @CurrentUser() user: UserPayload,
    @Body() body: { ids: string[] },
  ) {
    const ids = Array.isArray(body?.ids) ? body.ids : [];
    return this.transactionsService.removeMany(user.id, ids);
  }

  @Post('re-apply-categories')
  reApplyCategories(
    @CurrentUser() user: UserPayload,
    @Query('year') year: string,
    @Query('month') month: string,
  ) {
    const now = new Date();
    const y = year ? parseInt(year, 10) : now.getFullYear();
    const m = month ? parseInt(month, 10) : now.getMonth() + 1;
    if (Number.isNaN(y) || Number.isNaN(m) || m < 1 || m > 12) {
      throw new BadRequestException('Valid year and month are required');
    }

    return this.transactionsService.reApplyCategories(user.id, y, m);
  }

  @Delete()
  removeByDateRange(
    @CurrentUser() user: UserPayload,
    @Query('fromDate') fromDate: string,
    @Query('toDate') toDate: string,
    @Query('accountId') accountId?: string,
    @Query('categoryId') categoryId?: string,
    @Query('search') search?: string,
    @Query('expectedCount') expectedCount?: string,
  ) {
    if (!fromDate || !toDate) {
      throw new BadRequestException('fromDate and toDate are required');
    }
    return this.transactionsService.removeByDateRange(
      user.id,
      { fromDate, toDate, accountId, categoryId, search },
      expectedCount === undefined ? undefined : Number(expectedCount),
    );
  }
}

import type { CardMonthDto, SaveReconciliationDto } from './dto/card-month.dto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  buildCategoryMatchInput,
  matchCategoryDetailed,
} from '../imports/category-matcher';
import { decimalToString } from '../prisma/decimal-utils';
import { toCsv } from './transactions-csv';
import { assertOwnCategory, needsReview } from '../prisma/prisma-helpers';
import {
  loadMerchantRules,
  ruleCategory,
} from '../merchant-rules/merchant-rules';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';

/**
 * Date filter for list/delete. A date-only "to" (YYYY-MM-DD) means through the end of that day, so
 * rows stored after midnight (older imports sit at 04:00/05:00 UTC) are included.
 */
export function dateRangeFilter(
  fromDate?: string,
  toDate?: string,
): Prisma.DateTimeFilter | undefined {
  if (!fromDate && !toDate) return undefined;
  const range: Prisma.DateTimeFilter = {};
  if (fromDate) range.gte = new Date(fromDate);
  if (toDate) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(toDate)) {
      const next = new Date(toDate);
      next.setUTCDate(next.getUTCDate() + 1);
      range.lt = next;
    } else {
      range.lte = new Date(toDate);
    }
  }
  return range;
}

export const MAX_PAGE_SIZE = 250;

export interface TransactionFilters {
  search?: string;
  accountId?: string;
  categoryId?: string;
  fromDate?: string;
  toDate?: string;
  minAmount?: string;
  maxAmount?: string;
  page?: number;
  limit?: number;
  sortOrder?: 'asc' | 'desc';
}

@Injectable()
export class TransactionsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Where-clause for the list filters, shared by list, export and range deletion. */
  private filterWhere(
    userId: string,
    filters: TransactionFilters,
  ): Prisma.TransactionWhereInput {
    const where: Prisma.TransactionWhereInput = { userId };
    if (filters.accountId) where.accountId = filters.accountId;
    if (filters.categoryId === 'uncategorized')
      Object.assign(where, needsReview);
    else if (filters.categoryId) where.categoryId = filters.categoryId;
    const date = dateRangeFilter(filters.fromDate, filters.toDate);
    if (date) where.date = date;
    const search = filters.search?.trim();
    if (search) where.description = { contains: search, mode: 'insensitive' };
    if (filters.minAmount != null || filters.maxAmount != null) {
      where.amount = {};
      if (filters.minAmount != null)
        where.amount.gte = new Prisma.Decimal(filters.minAmount);
      if (filters.maxAmount != null)
        where.amount.lte = new Prisma.Decimal(filters.maxAmount);
    }
    return where;
  }

  private async requireCard(userId: string, accountId: string) {
    const account = await this.prisma.account.findFirst({
      where: {
        id: accountId,
        userId,
        type: { in: ['credit_card', 'credit card'], mode: 'insensitive' },
      },
      select: { id: true },
    });
    if (!account) throw new NotFoundException('Card not found.');
  }

  async saveReconciliation(
    userId: string,
    { accountId, year, month, owedCents }: SaveReconciliationDto,
  ) {
    await this.requireCard(userId, accountId);
    return this.prisma.cardReconciliation.upsert({
      where: { accountId_year_month: { accountId, year, month } },
      create: { accountId, year, month, owedCents },
      update: { owedCents },
      select: { owedCents: true },
    });
  }

  // Fetch the entire calendar month independently of transaction search and pagination.
  async cardActivity(userId: string, { accountId, year, month }: CardMonthDto) {
    await this.requireCard(userId, accountId);
    const [saved, rows] = await this.prisma.$transaction([
      this.prisma.cardReconciliation.findUnique({
        where: { accountId_year_month: { accountId, year, month } },
        select: { owedCents: true },
      }),
      this.prisma.transaction.findMany({
        where: {
          userId,
          accountId,
          date: {
            gte: new Date(Date.UTC(year, month - 1, 1)),
            lt: new Date(Date.UTC(year, month, 1)),
          },
        },
        select: {
          id: true,
          description: true,
          date: true,
          amount: true,
          myShare: true,
          isExcluded: true,
          type: true,
          categoryId: true,
          category: { select: { name: true } },
        },
        orderBy: [{ date: 'desc' }, { createdAt: 'asc' }, { id: 'asc' }],
      }),
    ]);
    return {
      owedCents: saved?.owedCents ?? 0,
      rows: rows.map((row) => ({
        id: row.id,
        description: row.description,
        day: row.date.toISOString().slice(0, 10),
        cents: row.amount.times(100).toNumber(),
        myCents: row.myShare?.times(100).toNumber() ?? null,
        omitted: row.isExcluded,
        type: row.type,
        categoryId: row.categoryId,
        category: row.category?.name ?? null,
      })),
    };
  }

  /** The filtered rows (no paging, oldest first) as CSV. */
  async exportCsv(
    userId: string,
    filters: TransactionFilters,
  ): Promise<string> {
    const rows = await this.prisma.transaction.findMany({
      where: this.filterWhere(userId, filters),
      include: {
        category: { select: { name: true } },
        account: { select: { name: true } },
      },
      orderBy: [{ date: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
      take: 20_000,
    });
    return toCsv(
      rows.map((t) => ({
        date: t.date,
        description: t.description,
        amount: t.amount.toString(),
        myShare: t.myShare?.toString() ?? null,
        category: t.category?.name ?? null,
        account: t.account.name,
        isExcluded: t.isExcluded,
        notes: t.notes,
      })),
    );
  }

  async findAll(userId: string, filters: TransactionFilters) {
    const where = this.filterWhere(userId, filters);

    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(MAX_PAGE_SIZE, Math.max(1, filters.limit ?? 20));
    const skip = (page - 1) * limit;

    const dateOrder = filters.sortOrder ?? 'desc';
    // Total of the filtered rows as shown: my share when split, omitted rows left out.
    const counted = { ...where, isExcluded: false };
    const [items, total, plain, split] = await Promise.all([
      this.prisma.transaction.findMany({
        where,
        include: { category: { select: { id: true, name: true } } },
        orderBy: [{ date: dateOrder }, { createdAt: 'asc' }, { id: 'asc' }],
        skip,
        take: limit,
      }),
      this.prisma.transaction.count({ where }),
      this.prisma.transaction.aggregate({
        where: { ...counted, myShare: null },
        _sum: { amount: true },
      }),
      this.prisma.transaction.aggregate({
        where: { ...counted, myShare: { not: null } },
        _sum: { myShare: true },
      }),
    ]);
    const sum = new Prisma.Decimal(plain._sum.amount ?? 0)
      .plus(split._sum.myShare ?? 0)
      .toFixed(2);

    return {
      items: items.map((t) => {
        const amount: string = decimalToString(t.amount) ?? '';
        const myShare: string | null = decimalToString(t.myShare);
        const balanceAfter: string | null = decimalToString(t.balanceAfter);

        return { ...t, amount, myShare, balanceAfter };
      }),
      total,
      page,
      limit,
      sum,
    };
  }

  async create(userId: string, dto: CreateTransactionDto) {
    const account = await this.prisma.account.findFirst({
      where: { id: dto.accountId, userId },
    });
    if (!account) {
      throw new BadRequestException('Account not found');
    }
    if (dto.categoryId) {
      await assertOwnCategory(this.prisma, userId, dto.categoryId);
    }

    const amount =
      dto.type === 'debit' ? -Math.abs(dto.amount) : Math.abs(dto.amount);

    const myShare =
      dto.myShare != null
        ? new Prisma.Decimal(
            dto.type === 'debit'
              ? -Math.abs(dto.myShare)
              : Math.abs(dto.myShare),
          )
        : undefined;

    const tx = await this.prisma.transaction.create({
      data: {
        userId,
        accountId: dto.accountId,
        date: new Date(dto.date),
        description: dto.description.trim(),
        amount: new Prisma.Decimal(amount),
        ...(myShare !== undefined && { myShare }),
        type: dto.type,
        categoryId: dto.categoryId || null,
        notes: dto.notes?.trim() || null,
      },
      include: { category: { select: { id: true, name: true } } },
    });

    return {
      ...tx,

      amount: decimalToString(tx.amount) ?? '',
      myShare: decimalToString(tx.myShare),
      balanceAfter: decimalToString(tx.balanceAfter),
    };
  }

  async remove(userId: string, id: string) {
    const tx = await this.prisma.transaction.findFirst({
      where: { id, userId },
    });
    if (!tx) {
      throw new NotFoundException('Transaction not found');
    }
    await this.prisma.transaction.delete({ where: { id } });
  }

  async removeMany(userId: string, ids: string[]) {
    const result = await this.prisma.transaction.deleteMany({
      where: { id: { in: ids }, userId },
    });
    return { deleted: result.count };
  }

  async removeByDateRange(
    userId: string,
    filters: TransactionFilters & { fromDate: string; toDate: string },
    expectedCount?: number,
  ) {
    const where = this.filterWhere(userId, filters);
    return this.prisma.$transaction(async (tx) => {
      const { count } = await tx.transaction.deleteMany({ where });
      if (expectedCount !== undefined && count !== expectedCount) {
        throw new ConflictException(
          'The matching count changed. Nothing was deleted. Review the list and try again.',
        );
      }
      return { deleted: count };
    });
  }

  /**
   * Categorize the month's uncategorized transactions by keyword.
   *
   * Only rows with no category (or the user's "Uncategorized" category) are touched: a category
   * the user picked is never overwritten. Matching is the same as CSV import (exact name, then
   * longest keyword). Month boundaries are UTC, like analytics, because dates are stored as UTC
   * midnight.
   */
  async reApplyCategories(
    userId: string,
    year: number,
    month: number,
  ): Promise<{ updated: number }> {
    const start = new Date(Date.UTC(year, month - 1, 1));
    const end = new Date(Date.UTC(year, month, 1));

    const categories = await this.prisma.category.findMany({
      where: { userId },
      select: { id: true, name: true, keywords: true, isActive: true },
    });
    const uncategorized = categories.find(
      (c) => c.name.toLowerCase() === 'uncategorized',
    );
    const matchInput = buildCategoryMatchInput(
      categories.filter((c) => c.isActive && c.id !== uncategorized?.id),
    );

    const transactions = await this.prisma.transaction.findMany({
      where: {
        userId,
        date: { gte: start, lt: end },
        isExcluded: false,
        OR: [
          { categoryId: null },
          ...(uncategorized ? [{ categoryId: uncategorized.id }] : []),
        ],
      },
      select: { id: true, description: true },
    });

    const merchantRules = await loadMerchantRules(this.prisma, userId);
    let updated = 0;
    for (const tx of transactions) {
      const categoryId =
        ruleCategory(merchantRules, tx.description) ??
        matchCategoryDetailed(tx.description, matchInput).categoryId;
      if (!categoryId) continue;
      await this.prisma.transaction.update({
        where: { id: tx.id },
        data: { categoryId },
      });
      updated++;
    }

    return { updated };
  }

  async update(userId: string, id: string, dto: UpdateTransactionDto) {
    const tx = await this.prisma.transaction.findFirst({
      where: { id, userId },
    });
    if (!tx) {
      throw new NotFoundException('Transaction not found');
    }

    const data: Prisma.TransactionUpdateInput = {};
    if (dto.date !== undefined) data.date = new Date(dto.date);
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.categoryId) {
      await assertOwnCategory(this.prisma, userId, dto.categoryId);
    }
    if (dto.categoryId !== undefined) {
      data.category =
        dto.categoryId === null
          ? { disconnect: true }
          : { connect: { id: dto.categoryId } };
    }
    if (dto.notes !== undefined) data.notes = dto.notes;
    if (dto.isExcluded !== undefined) data.isExcluded = dto.isExcluded;
    if (dto.type !== undefined) data.type = dto.type;

    if (dto.amount !== undefined || dto.type !== undefined) {
      // Use explicit type when provided (so user can flip debit/credit); else preserve current sign
      const magnitude =
        dto.amount !== undefined
          ? Math.abs(dto.amount)
          : Math.abs(Number(tx.amount));
      const sign =
        dto.type !== undefined
          ? dto.type === 'debit'
            ? -1
            : 1
          : Number(tx.amount) < 0
            ? -1
            : 1;
      data.amount = new Prisma.Decimal(sign * magnitude);
    }

    if (dto.myShare !== undefined) {
      const sign = Number(tx.amount) < 0 ? -1 : 1;
      data.myShare =
        dto.myShare === null
          ? null
          : new Prisma.Decimal(sign * Math.abs(dto.myShare));
    }

    const updated = await this.prisma.transaction.update({
      where: { id },
      data,
      include: { category: { select: { id: true, name: true } } },
    });
    return {
      ...updated,

      amount: decimalToString(updated.amount) ?? '',
      myShare: decimalToString(updated.myShare),
      balanceAfter: decimalToString(updated.balanceAfter),
    };
  }
}

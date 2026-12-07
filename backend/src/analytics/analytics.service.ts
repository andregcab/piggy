import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export type TrendsPointDto = {
  year: number;
  month: number;
  savings: number;
};

import {
  detectSubscriptions,
  SUBSCRIPTION_WINDOW_MONTHS,
} from './subscriptions';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Spending per category key (category id, or 'uncategorized') for one month. */
  private async spendByCategory(
    userId: string,
    year: number,
    month: number,
  ): Promise<Map<string, number>> {
    const rows = await this.prisma.transaction.findMany({
      where: {
        userId,
        date: {
          gte: new Date(Date.UTC(year, month - 1, 1)),
          lt: new Date(Date.UTC(year, month, 1)),
        },
        amount: { lt: 0 },
        isExcluded: false,
      },
      select: { amount: true, myShare: true, categoryId: true },
    });
    const totals = new Map<string, number>();
    for (const r of rows) {
      const key = r.categoryId ?? 'uncategorized';
      totals.set(
        key,
        (totals.get(key) ?? 0) + Math.abs(Number(r.myShare ?? r.amount)),
      );
    }
    return totals;
  }

  async getMonthlySummary(
    userId: string,
    year: number,
    month: number,
    { details = true }: { details?: boolean } = {},
  ) {
    // Use UTC month boundaries so the filter is timezone-independent and matches calendar month.
    const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
    const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));

    const [transactions, revenueOverride, user, additionalIncomes] =
      await Promise.all([
        this.prisma.transaction.findMany({
          where: {
            userId,
            date: { gte: start, lte: end },
            amount: { lt: 0 },
            isExcluded: false,
          },
          include: {
            category: { select: { id: true, name: true, isFixed: true } },
          },
        }),
        this.prisma.revenue.findUnique({
          where: {
            userId_year_month: { userId, year, month },
          },
        }),
        this.prisma.user.findUnique({
          where: { id: userId },
          select: { monthlyIncome: true },
        }),
        this.prisma.additionalIncome.findMany({
          where: { userId, year, month },
        }),
      ]);

    const budgets = await this.prisma.categoryBudget.findMany({
      where: { userId },
      include: {
        category: {
          select: { id: true, name: true, isFixed: true, isActive: true },
        },
      },
    });
    const budgetByCategory: Record<string, number> = {};
    const isFixedByCategory: Record<string, boolean> = {};
    for (const b of budgets) {
      if (!b.category.isActive) continue;
      budgetByCategory[b.categoryId] = Number(b.amount);
      isFixedByCategory[b.categoryId] = b.category.isFixed;
    }

    const byCategory: Record<
      string,
      { name: string; total: number; budget: number; isFixed: boolean }
    > = {};
    let totalSpend = 0;
    for (const tx of transactions) {
      const amt = Number(tx.myShare ?? tx.amount);
      totalSpend += Math.abs(amt);
      const key = tx.category?.id ?? 'uncategorized';
      const name = tx.category?.name ?? 'Uncategorized';
      if (!byCategory[key]) {
        byCategory[key] = {
          name,
          total: 0,
          budget: budgetByCategory[key] ?? 0,
          isFixed: tx.category?.isFixed ?? isFixedByCategory[key] ?? false,
        };
      }
      byCategory[key].total += Math.abs(amt);
    }
    for (const [catId, budget] of Object.entries(budgetByCategory)) {
      const cat = budgets.find((b) => b.categoryId === catId)?.category;
      if (!cat?.isActive) continue;
      if (!byCategory[catId]) {
        byCategory[catId] = {
          name: cat.name ?? 'Unknown',
          total: 0,
          budget,
          isFixed: isFixedByCategory[catId] ?? false,
        };
      }
    }

    // Base income always comes from the profile default unless this month has an override.
    // (Do not require "activity" first: a new month with no transactions still shows default
    // income in the UI, and expected fixed totals can make expenses non-zero.)
    const baseRevenue = revenueOverride
      ? Number(revenueOverride.amount)
      : user?.monthlyIncome != null
        ? Number(user.monthlyIncome)
        : 0;
    const additionalTotal = additionalIncomes.reduce(
      (sum, i) => sum + Number(i.amount),
      0,
    );
    const totalRevenue = baseRevenue + additionalTotal;
    const savings = totalRevenue - totalSpend;

    // Context for the dashboard (skipped for trends, which only need savings).
    let previous = new Map<string, number>();
    let uncategorizedCount = 0;
    let dataThrough: string | null = null;
    if (details) {
      const prev =
        month === 1 ? { y: year - 1, m: 12 } : { y: year, m: month - 1 };
      const [prevTotals, uncategorized, latest] = await Promise.all([
        this.spendByCategory(userId, prev.y, prev.m),
        this.prisma.transaction.count({
          where: {
            userId,
            date: { gte: start, lte: end },
            isExcluded: false,
            OR: [
              { categoryId: null },
              {
                category: {
                  name: { equals: 'Uncategorized', mode: 'insensitive' },
                },
              },
            ],
          },
        }),
        this.prisma.transaction.aggregate({
          where: { userId },
          _max: { date: true },
        }),
      ]);
      previous = prevTotals;
      uncategorizedCount = uncategorized;
      dataThrough = latest._max.date?.toISOString().slice(0, 10) ?? null;
    }

    return {
      year,
      month,
      uncategorizedCount,
      dataThrough,
      totalSpend: Math.round(totalSpend * 100) / 100,
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      savings: Math.round(savings * 100) / 100,
      byCategory: Object.entries(byCategory).map(
        ([id, { name, total, budget, isFixed }]) => ({
          id,
          name,
          total: Math.round(total * 100) / 100,
          previousTotal: Math.round((previous.get(id) ?? 0) * 100) / 100,
          budget: Math.round(budget * 100) / 100,
          isFixed,
        }),
      ),
    };
  }

  /** Last N months ending at (year, month). Each point has savings for that month. */
  async getTrends(
    userId: string,
    year: number,
    month: number,
    months: number = 12,
  ): Promise<TrendsPointDto[]> {
    // Months before the first transaction would count the whole income as saved.
    const first = await this.prisma.transaction.aggregate({
      where: { userId },
      _min: { date: true },
    });
    if (!first._min.date) return [];
    const firstIndex =
      first._min.date.getUTCFullYear() * 12 + first._min.date.getUTCMonth();

    const points: TrendsPointDto[] = [];
    for (let i = months - 1; i >= 0; i--) {
      let m = month - i;
      let y = year;
      while (m < 1) {
        m += 12;
        y -= 1;
      }
      while (m > 12) {
        m -= 12;
        y += 1;
      }
      if (y * 12 + (m - 1) < firstIndex) continue;
      const summary = await this.getMonthlySummary(userId, y, m, {
        details: false,
      });
      points.push({
        year: summary.year,
        month: summary.month,
        savings: summary.savings,
      });
    }
    return points;
  }

  /** Recurring charges around (year, month); see detectSubscriptions. */
  async getSubscriptions(userId: string, year: number, month: number) {
    const rows = await this.prisma.transaction.findMany({
      where: {
        userId,
        date: {
          gte: new Date(Date.UTC(year, month - SUBSCRIPTION_WINDOW_MONTHS, 1)),
          lt: new Date(Date.UTC(year, month, 1)),
        },
        amount: { lt: 0 },
        isExcluded: false,
      },
      select: {
        date: true,
        description: true,
        amount: true,
        myShare: true,
        category: { select: { name: true } },
      },
    });
    return detectSubscriptions(
      rows.map((r) => ({
        date: r.date,
        description: r.description,
        amount: Math.abs(Number(r.myShare ?? r.amount)),
        categoryName: r.category?.name ?? null,
      })),
      year,
      month,
    );
  }
}

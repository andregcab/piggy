import { Injectable, NotFoundException } from '@nestjs/common';
import { assertOwnCategory } from '../prisma/prisma-helpers';
import { PrismaService } from '../prisma/prisma.service';
import { RememberMerchantDto } from './dto/remember-merchant.dto';
import { merchantKey } from './merchant-key';

const ruleSelect = {
  id: true,
  merchant: true,
  createdAt: true,
  category: { select: { id: true, name: true } },
} as const;

@Injectable()
export class MerchantRulesService {
  constructor(private readonly prisma: PrismaService) {}

  list(userId: string) {
    return this.prisma.merchantRule.findMany({
      where: { userId },
      select: ruleSelect,
      orderBy: { merchant: 'asc' },
    });
  }

  /** Create or update the rule for a transaction's merchant; optionally file similar rows now. */
  async remember(userId: string, dto: RememberMerchantDto) {
    const tx = await this.prisma.transaction.findFirst({
      where: { id: dto.transactionId, userId },
      select: { description: true },
    });
    if (!tx) throw new NotFoundException('Transaction not found');
    await assertOwnCategory(this.prisma, userId, dto.categoryId);

    const merchant = merchantKey(tx.description);
    const rule = await this.prisma.merchantRule.upsert({
      where: { userId_merchant: { userId, merchant } },
      create: { userId, merchant, categoryId: dto.categoryId },
      update: { categoryId: dto.categoryId },
      select: ruleSelect,
    });

    let updated = 0;
    if (dto.applyToSimilar) {
      // Only rows still waiting for a category; anything the user chose stays.
      const candidates = await this.prisma.transaction.findMany({
        where: {
          userId,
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
        select: { id: true, description: true },
      });
      const ids = candidates
        .filter((c) => merchantKey(c.description) === merchant)
        .map((c) => c.id);
      if (ids.length > 0) {
        updated = (
          await this.prisma.transaction.updateMany({
            where: { id: { in: ids }, userId },
            data: { categoryId: dto.categoryId },
          })
        ).count;
      }
    }
    return { rule, updated };
  }

  async remove(userId: string, id: string) {
    const { count } = await this.prisma.merchantRule.deleteMany({
      where: { id, userId },
    });
    if (count === 0) throw new NotFoundException('Rule not found');
  }
}

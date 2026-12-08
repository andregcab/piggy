import type { PrismaService } from '../prisma/prisma.service';
import { merchantKey } from './merchant-key';

/** A user's merchant rules as merchantKey → categoryId, for import and re-apply. */
export async function loadMerchantRules(
  prisma: Pick<PrismaService, 'merchantRule'>,
  userId: string,
): Promise<Map<string, string>> {
  const rules = await prisma.merchantRule.findMany({
    where: { userId },
    select: { merchant: true, categoryId: true },
  });
  return new Map(rules.map((r) => [r.merchant, r.categoryId]));
}

/** The category a merchant rule assigns to this description, if any. */
export function ruleCategory(
  rules: Map<string, string>,
  description: string,
): string | undefined {
  return rules.get(merchantKey(description));
}

import { displayMerchant } from '@/lib/merchant-name';

/** Offer shown after changing a transaction's category. */
export function rememberPrompt(description: string, categoryName: string): string {
  return `Always file ${displayMerchant(description)} as ${categoryName}?`;
}

/** Confirmation after saving a merchant rule. */
export function rememberResult(updated: number, categoryName: string): string {
  if (updated === 0) return 'Remembered for next time.';
  const rows = `${updated} similar transaction${updated === 1 ? '' : 's'}`;
  return `Remembered. Also filed ${rows} as ${categoryName}.`;
}

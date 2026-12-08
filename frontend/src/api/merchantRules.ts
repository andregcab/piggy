import { api } from '@/api/client';

export type MerchantRule = {
  id: string;
  /** Merchant key, e.g. "beanery store". */
  merchant: string;
  createdAt: string;
  category: { id: string; name: string };
};

export async function getMerchantRules(): Promise<MerchantRule[]> {
  return api<MerchantRule[]>('/merchant-rules');
}

export async function rememberMerchant(body: {
  transactionId: string;
  categoryId: string;
  applyToSimilar?: boolean;
}): Promise<{ rule: MerchantRule; updated: number }> {
  return api('/merchant-rules', { method: 'POST', body: JSON.stringify(body) });
}

export async function deleteMerchantRule(id: string): Promise<void> {
  return api(`/merchant-rules/${id}`, { method: 'DELETE' });
}

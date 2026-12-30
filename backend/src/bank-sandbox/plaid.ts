import { Injectable } from '@nestjs/common';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { appOrigins } from '../app.setup';
import { FeedError, type Page } from './feed';

type Tx = {
  transaction_id: string;
  account_id: string;
  name: string;
  merchant_name?: string;
  date: string;
  amount: number;
  pending: boolean;
  iso_currency_code?: string | null;
  pending_transaction_id?: string | null;
};
type SyncResponse = {
  accounts: { account_id: string; name: string; mask?: string }[];
  added: Tx[];
  modified: Tx[];
  removed: { transaction_id: string }[];
  has_more: boolean;
  next_cursor: string;
  transactions_update_status: string;
};
type LinkResult = { public_token: string; institution?: { name: string } };
type LinkSession = {
  finished_at?: string;
  results?: { item_add_results?: LinkResult[] };
  on_success?: LinkResult;
};
type Endpoint =
  | '/link/token/create'
  | '/link/token/get'
  | '/item/public_token/exchange'
  | '/transactions/sync'
  | '/item/remove'
  | '/sandbox/item/reset_login';

@Injectable()
export class PlaidSandbox {
  ready() {
    return !!(
      process.env.PLAID_SANDBOX_CLIENT_ID &&
      process.env.PLAID_SANDBOX_SECRET &&
      /^[a-f\d]{64}$/i.test(process.env.PIGGY_SANDBOX_TOKEN_KEY ?? '')
    );
  }

  // A dedicated key stays outside the DB. Bind each ciphertext to its user and purpose.
  private key() {
    if (!this.ready()) throw new FeedError('NOT_CONFIGURED');
    return Buffer.from(process.env.PIGGY_SANDBOX_TOKEN_KEY!, 'hex');
  }

  private seal(value: string, scope: string) {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key(), iv);
    cipher.setAAD(Buffer.from(scope));
    const contents = Buffer.concat([
      cipher.update(value, 'utf8'),
      cipher.final(),
    ]);
    return Buffer.concat([iv, cipher.getAuthTag(), contents]).toString(
      'base64',
    );
  }

  private open(value: string, scope: string) {
    const data = Buffer.from(value, 'base64');
    const cipher = createDecipheriv(
      'aes-256-gcm',
      this.key(),
      data.subarray(0, 12),
    );
    cipher.setAuthTag(data.subarray(12, 28));
    cipher.setAAD(Buffer.from(scope));
    return Buffer.concat([
      cipher.update(data.subarray(28)),
      cipher.final(),
    ]).toString('utf8');
  }

  private async call<T>(path: Endpoint, body: object): Promise<T> {
    if (!this.ready()) throw new FeedError('NOT_CONFIGURED');
    const result = await fetch('https://sandbox.plaid.com' + path, {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
      headers: {
        'Content-Type': 'application/json',
        'Plaid-Version': '2020-09-14',
        'PLAID-CLIENT-ID': process.env.PLAID_SANDBOX_CLIENT_ID!,
        'PLAID-SECRET': process.env.PLAID_SANDBOX_SECRET!,
      },
      body: JSON.stringify(body),
    });
    const data = (await result.json()) as T & { error_code?: string };
    if (!result.ok) throw new FeedError(data.error_code ?? 'PROVIDER_ERROR');
    return data;
  }

  async start(userId: string, access: string | null) {
    const link = await this.call<{
      link_token: string;
      hosted_link_url: string;
    }>('/link/token/create', {
      client_name: 'Piggy Sandbox',
      language: 'en',
      country_codes: ['US'],
      user: { client_user_id: userId },
      ...(access
        ? { access_token: this.open(access, 'access:' + userId) }
        : { products: ['transactions'] }),
      hosted_link: {
        completion_redirect_uri: appOrigins()[0] + '/import/bank?return=1',
        url_lifetime_seconds: 900,
      },
    });
    const url = new URL(link.hosted_link_url);
    if (
      url.origin !== 'https://secure.plaid.com' ||
      !link.link_token.startsWith('link-sandbox-')
    )
      throw new FeedError('INVALID_LINK');
    return {
      url: url.href,
      link: this.seal(link.link_token, 'link:' + userId),
    };
  }

  async finish(userId: string, link: string, updating: boolean) {
    const data = await this.call<{ link_sessions: LinkSession[] }>(
      '/link/token/get',
      { link_token: this.open(link, 'link:' + userId) },
    );
    const session = data.link_sessions.find(
      (s) =>
        s.finished_at && (s.on_success || s.results?.item_add_results?.length),
    );
    if (!session) throw new FeedError('INCOMPLETE');
    if (updating) return {};
    const item = session.results?.item_add_results?.[0] ?? session.on_success;
    if (!item?.public_token?.startsWith('public-sandbox-'))
      throw new FeedError('INCOMPLETE');
    const result = await this.call<{ access_token: string }>(
      '/item/public_token/exchange',
      { public_token: item.public_token },
    );
    if (!result.access_token.startsWith('access-sandbox-'))
      throw new FeedError('INVALID_TOKEN');
    return {
      access: this.seal(result.access_token, 'access:' + userId),
      institution: item.institution?.name ?? 'Test bank',
    };
  }

  async page(
    userId: string,
    access: string,
    cursor: string | null,
  ): Promise<Page> {
    const data = await this.call<SyncResponse>('/transactions/sync', {
      access_token: this.open(access, 'access:' + userId),
      count: 500,
      ...(cursor ? { cursor } : {}),
    });
    if (
      typeof data.next_cursor !== 'string' ||
      typeof data.has_more !== 'boolean'
    )
      throw new FeedError('INVALID_PAGE');
    const accounts = new Map(
      data.accounts.map((a) => [
        a.account_id,
        a.name + (a.mask ? ' •• ' + a.mask : ''),
      ]),
    );
    const removed = data.removed.map((tx) => tx.transaction_id);
    const changes = [...data.added, ...data.modified].map((tx) => {
      if (tx.iso_currency_code && tx.iso_currency_code !== 'USD')
        throw new FeedError('CURRENCY');
      if (tx.pending_transaction_id) removed.push(tx.pending_transaction_id);
      if (!tx.transaction_id || !tx.date || !Number.isFinite(tx.amount))
        throw new FeedError('INVALID_ROW');
      return {
        id: tx.transaction_id,
        account: accounts.get(tx.account_id) ?? 'Test account',
        day: tx.date,
        name: tx.merchant_name || tx.name,
        cents: -Math.round(tx.amount * 100),
        pending: tx.pending,
      };
    });
    return {
      changes,
      removed,
      cursor: data.next_cursor,
      more: data.has_more,
      waiting: ['NOT_READY', 'INITIAL_UPDATE_COMPLETE'].includes(
        data.transactions_update_status,
      ),
    };
  }

  async reset(userId: string, access: string) {
    await this.call('/sandbox/item/reset_login', {
      access_token: this.open(access, 'access:' + userId),
    });
  }

  async remove(userId: string, access: string) {
    await this.call('/item/remove', {
      access_token: this.open(access, 'access:' + userId),
    });
  }
}

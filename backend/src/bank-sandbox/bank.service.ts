import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  OnModuleDestroy,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { BankSandbox, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { canManageInvites } from '../auth/registration';
import type { UserPayload } from '../auth/types/user-payload';
import { collect, type Entry, FeedError, samplePage } from './feed';
import { PlaidSandbox } from './plaid';

const minute = 60000;
const clearLink = { link: null, linkSession: null, linkExpiry: null };
const isConnected = (bank: BankSandbox) =>
  bank.source === 'sample' || !!bank.access;
const busy = () =>
  new ConflictException('The bank connection changed. Refresh and try again.');

@Injectable()
export class BankService implements OnModuleInit, OnModuleDestroy {
  constructor(
    private readonly db: PrismaService,
    private readonly plaid: PlaidSandbox,
  ) {}
  private timer?: NodeJS.Timeout;
  private running = false;
  private active = new Set<string>();

  onModuleInit() {
    if (process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => {
      void this.runDue().catch(() => {
        /* retry on the next tick */
      });
    }, minute);
    this.timer.unref();
  }
  onModuleDestroy() {
    clearInterval(this.timer);
  }

  async runDue() {
    if (this.running) return;
    this.running = true;
    try {
      const due = await this.db.bankSandbox.findMany({
        where: { nextSync: { lte: new Date() }, reconnect: false },
        orderBy: { nextSync: 'asc' },
        take: 20,
        select: { userId: true },
      });
      for (const { userId } of due) {
        try {
          await this.exclusive(userId, async () => {
            const bank = await this.get(userId);
            if (
              bank?.nextSync &&
              bank.nextSync <= new Date() &&
              !bank.reconnect
            )
              await this.pull(bank);
          });
        } catch {
          /* One unavailable test bank must not block the others. */
        }
      }
      await this.db.bankSandbox.deleteMany({
        where: {
          source: 'plaid',
          access: null,
          linkExpiry: { lte: new Date() },
        },
      });
      await this.db.bankSandbox.updateMany({
        where: { linkExpiry: { lte: new Date() } },
        data: clearLink,
      });
    } finally {
      this.running = false;
    }
  }

  private get(userId: string) {
    return this.db.bankSandbox.findUnique({ where: { userId } });
  }

  // Serialize user actions with the timer. The revision check also fences stale DB writes.
  private async exclusive<T>(id: string, work: () => Promise<T>) {
    if (this.active.has(id)) throw busy();
    this.active.add(id);
    try {
      return await work();
    } finally {
      this.active.delete(id);
    }
  }

  private async change(bank: BankSandbox, data: Prisma.BankSandboxUpdateInput) {
    const saved = await this.db.bankSandbox.updateManyAndReturn({
      where: { id: bank.id, userId: bank.userId, revision: bank.revision },
      data: { ...data, revision: { increment: 1 } },
    });
    if (!saved.length) throw busy();
    return saved[0];
  }

  async view(user: UserPayload) {
    const bank = await this.get(user.id);
    const canLink = canManageInvites(user.id) && this.plaid.ready();
    const pending = !!(
      bank?.linkExpiry &&
      bank.linkExpiry > new Date() &&
      bank.linkSession === user.sessionId
    );
    const connection =
      bank && isConnected(bank)
        ? {
            source: bank.source,
            institution: bank.institution,
            reconnect: bank.reconnect,
            failed: bank.failed,
            lastSync: bank.lastSync,
            nextSync: bank.nextSync,
            entries: bank.snapshot as Entry[],
          }
        : null;
    return { canLink, pending, connection };
  }

  private async pull(bank: BankSandbox, purchase = false) {
    if (bank.reconnect || !isConnected(bank)) throw busy();
    try {
      const result = await collect(
        bank.snapshot as Entry[],
        bank.cursor,
        (cursor) =>
          bank.source === 'sample'
            ? Promise.resolve(samplePage(bank.createdAt, cursor, purchase))
            : this.plaid.page(bank.userId, bank.access!, cursor),
      );
      const ready = !(result.waiting && !result.rows.length);
      return await this.change(bank, {
        snapshot:
          bank.source === 'sample' ? result.rows.slice(0, 250) : result.rows,
        cursor: result.cursor,
        failed: false,
        lastSync: ready ? new Date() : bank.lastSync,
        nextSync: new Date(
          Date.now() + (result.waiting ? minute : 1440 * minute),
        ),
      });
    } catch (err) {
      if (err instanceof ConflictException) throw err;
      const code = err instanceof FeedError ? err.message : '';
      const reconnect = code === 'ITEM_LOGIN_REQUIRED';
      return this.change(bank, {
        reconnect,
        failed: !reconnect && code !== 'PRODUCT_NOT_READY',
        nextSync: reconnect
          ? null
          : new Date(
              Date.now() +
                (code === 'PRODUCT_NOT_READY' ? minute : 15 * minute),
            ),
      });
    }
  }

  async act(user: UserPayload, action: string) {
    if (
      action === 'link' &&
      !(canManageInvites(user.id) && this.plaid.ready())
    ) {
      throw new ForbiddenException(
        'Plaid Sandbox is unavailable. Connect a sample bank instead.',
      );
    }
    return this.exclusive(user.id, async () => {
      try {
        const bank = await this.get(user.id);
        if (action === 'sample' && !bank) {
          const created = await this.db.bankSandbox.create({
            data: {
              userId: user.id,
              source: 'sample',
              institution: 'Juniper Bank',
              nextSync: new Date(),
            },
          });
          await this.pull(created);
        } else if (
          action === 'link' &&
          (!bank ||
            (bank.source === 'plaid' && (!bank.access || bank.reconnect)))
        ) {
          const { url, link } = await this.plaid.start(
            user.id,
            bank?.access ?? null,
          );
          const state = {
            link,
            linkSession: user.sessionId,
            linkExpiry: new Date(Date.now() + 15 * minute),
          };
          if (bank) await this.change(bank, state);
          else
            await this.db.bankSandbox.create({
              data: {
                userId: user.id,
                source: 'plaid',
                institution: 'Test bank',
                ...state,
              },
            });
          return { url };
        } else if (!bank) {
          throw busy();
        } else if (
          action === 'finish' &&
          bank.link &&
          bank.linkSession === user.sessionId &&
          bank.linkExpiry &&
          bank.linkExpiry > new Date() &&
          canManageInvites(user.id)
        ) {
          const result = await this.plaid.finish(
            user.id,
            bank.link,
            !!bank.access,
          );
          const linked = await this.change(bank, {
            ...clearLink,
            ...result,
            reconnect: false,
            nextSync: new Date(),
          });
          await this.pull(linked);
        } else if (action === 'disconnect') {
          if (bank.access) await this.plaid.remove(user.id, bank.access);
          await this.db.bankSandbox.delete({
            where: { id: bank.id, userId: user.id },
          });
        } else if (
          action === 'sync' ||
          (action === 'purchase' && bank.source === 'sample')
        ) {
          await this.pull(bank, action === 'purchase');
        } else if (
          action === 'expire' &&
          isConnected(bank) &&
          !bank.reconnect
        ) {
          if (bank.access) await this.plaid.reset(user.id, bank.access);
          await this.change(bank, {
            reconnect: true,
            failed: false,
            nextSync: null,
          });
        } else if (
          action === 'reconnect' &&
          bank.source === 'sample' &&
          bank.reconnect
        ) {
          await this.pull(
            await this.change(bank, { reconnect: false, nextSync: new Date() }),
          );
        } else
          throw new BadRequestException(
            'That action is unavailable for this test connection.',
          );
        return await this.view(user);
      } catch (error) {
        if (
          error instanceof ConflictException ||
          error instanceof BadRequestException
        )
          throw error;
        if (error instanceof FeedError && error.message === 'INCOMPLETE')
          throw new BadRequestException(
            'Plaid hasn’t confirmed the connection. Try again or cancel setup.',
          );
        throw new ServiceUnavailableException(
          'Couldn’t complete that bank request. Try again.',
        );
      }
    });
  }
}

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PrismaService } from '../src/prisma/prisma.service';
import {
  authed,
  createTestApp,
  registerUser,
  resetDatabase,
  TestApp,
} from './e2e-utils';

type ImportResult = {
  imported: number;
  skipped: number;
  possibleDuplicates: {
    imported: { description: string; date: string; amount: string };
    existing: { id: string; description: string; date: string; amount: string };
  }[];
};
type Tx = { id: string; description: string };

const HEADER =
  'Transaction Date,Post Date,Description,Category,Type,Amount,Memo';
const row = (post: string, desc: string, amount: string) =>
  `${post},${post},${desc},Travel,Sale,${amount},`;

// Chase-style exports, newest first. The second export overlaps the first, lists rows in a different
// order, and has two more identical subway taps on the 15th (that day was still posting earlier).
const firstHalf = [
  HEADER,
  row('11/15/2026', 'TRANSIT*CITY PAYGO', '-3.00'),
  row('11/15/2026', 'TRANSIT*CITY PAYGO', '-3.00'),
  row('11/12/2026', 'BAKERY ON MAIN', '-4.50'),
  row('11/09/2026', 'TRANSIT*CITY PAYGO', '-3.00'),
  row('11/09/2026', 'TRANSIT*CITY PAYGO', '-3.00'),
  row('11/09/2026', 'TRANSIT*CITY PAYGO', '-3.00'),
  row('11/02/2026', 'A&amp;B HARDWARE STORE', '-199.99'),
].join('\n');

const fullMonth = [
  HEADER,
  row('11/30/2026', 'BEANERY STORE 10101', '-5.75'),
  row('11/22/2026', 'TRANSIT*CITY PAYGO', '-3.00'),
  row('11/15/2026', 'TRANSIT*CITY PAYGO', '-3.00'),
  row('11/15/2026', 'TRANSIT*CITY PAYGO', '-3.00'),
  row('11/15/2026', 'TRANSIT*CITY PAYGO', '-3.00'),
  row('11/15/2026', 'TRANSIT*CITY PAYGO', '-3.00'),
  row('11/09/2026', 'TRANSIT*CITY PAYGO', '-3.00'),
  row('11/12/2026', 'BAKERY ON MAIN', '-4.50'),
  row('11/09/2026', 'TRANSIT*CITY PAYGO', '-3.00'),
  row('11/02/2026', 'A&amp;B HARDWARE STORE', '-199.99'),
  row('11/09/2026', 'TRANSIT*CITY PAYGO', '-3.00'),
].join('\n');

describe('CSV import dedupe (e2e)', () => {
  let app: TestApp;
  let alice: ReturnType<typeof authed>;
  let accountId: string;

  beforeAll(async () => {
    app = await createTestApp();
  });
  beforeEach(async () => {
    await resetDatabase(app);
    alice = authed(app, (await registerUser(app, 'alice')).token);
    accountId = (
      (
        await alice
          .post('/accounts')
          .send({ name: 'Card', type: 'credit_card' })
          .expect(201)
      ).body as { id: string }
    ).id;
  });
  afterAll(async () => {
    await app.close();
  });

  const importCsv = async (csv: string, account = accountId) =>
    (
      await alice
        .post('/imports')
        .field('accountId', account)
        .attach('file', Buffer.from(csv), 'activity.csv')
        .expect(201)
    ).body as ImportResult;

  const november = async () =>
    (
      await alice
        .get(
          `/transactions?accountId=${accountId}&fromDate=2026-11-01&toDate=2026-11-30T23:59:59Z&limit=100`,
        )
        .expect(200)
    ).body as { items: Tx[]; total: number };

  it('imports an overlapping export without duplicating the days it already has', async () => {
    expect(await importCsv(firstHalf)).toMatchObject({
      imported: 7,
      skipped: 0,
    });

    // New: Nov 30, Nov 22, and the 3rd and 4th tap on the 15th.
    expect(await importCsv(fullMonth)).toMatchObject({
      imported: 4,
      skipped: 7,
    });
    expect((await november()).total).toBe(11);

    expect(await importCsv(fullMonth)).toMatchObject({
      imported: 0,
      skipped: 11,
    });
    expect(await importCsv(firstHalf)).toMatchObject({
      imported: 0,
      skipped: 7,
    });
    expect((await november()).total).toBe(11);
  });

  it('still recognizes a row after its description is edited in piggy', async () => {
    await importCsv(firstHalf);
    const coffee = (await november()).items.find(
      (t) => t.description === 'BAKERY ON MAIN',
    )!;
    await alice
      .patch(`/transactions/${coffee.id}`)
      .send({ description: 'Coffee with Sam' })
      .expect(200);

    expect(await importCsv(firstHalf)).toMatchObject({
      imported: 0,
      skipped: 7,
    });
  });

  it('flags new rows that look like a pending charge typed in by hand', async () => {
    const add = (date: string, description: string, amount: number) =>
      alice
        .post('/transactions')
        .send({ accountId, type: 'debit', date, description, amount })
        .expect(201);
    await add('2026-11-01', 'A and B tools', 199.99); // same amount, 1 day before: flagged
    await add('2026-11-12', 'coffee', 9.99); // different amount: not flagged
    await add('2026-10-20', 'old thing', 4.5); // same amount but 23 days away: not flagged

    const result = await importCsv(firstHalf);
    expect(result.imported).toBe(7);
    expect(result.possibleDuplicates).toHaveLength(1);
    expect(result.possibleDuplicates[0]).toMatchObject({
      imported: { description: 'A&B HARDWARE STORE', amount: '-199.99' },
      existing: { description: 'A and B tools', amount: '-199.99' },
    });
  });

  it('keeps accounts separate', async () => {
    await importCsv(firstHalf);
    const other = (
      (
        await alice
          .post('/accounts')
          .send({ name: 'Other', type: 'checking' })
          .expect(201)
      ).body as { id: string }
    ).id;
    expect(await importCsv(firstHalf, other)).toMatchObject({
      imported: 7,
      skipped: 0,
    });
  });

  it('recognizes rows imported before fingerprints once the backfill migration has run', async () => {
    // Simulate rows imported by the old importer: same data, old-style externalIds.
    const prisma = app.get(PrismaService);
    const account = await prisma.account.findUniqueOrThrow({
      where: { id: accountId },
    });
    const legacy = [
      ['2026-11-15', 'TRANSIT*CITY PAYGO', '-3.00'],
      ['2026-11-15', 'TRANSIT*CITY PAYGO', '-3.00'],
      ['2026-11-12', 'BAKERY ON MAIN', '-4.50'],
      ['2026-11-09', 'TRANSIT*CITY PAYGO', '-3.00'],
      ['2026-11-09', 'TRANSIT*CITY PAYGO', '-3.00'],
      ['2026-11-09', 'TRANSIT*CITY PAYGO', '-3.00'],
      ['2026-11-02', 'A&B HARDWARE STORE', '-199.99'],
    ];
    for (const [i, [date, description, amount]] of legacy.entries()) {
      await prisma.transaction.create({
        data: {
          userId: account.userId,
          accountId,
          // Legacy rows were sometimes stored at local midnight Eastern (05:00 UTC).
          date: new Date(`${date}T${i % 2 ? '05' : '00'}:00:00Z`),
          description,
          amount,
          type: 'Sale',
          externalId: `ext-legacy-${i}`,
        },
      });
    }
    const backfill = readFileSync(
      join(
        __dirname,
        '../prisma/migrations/20261207010000_import_fingerprints/migration.sql',
      ),
      'utf8',
    );
    await prisma.$executeRawUnsafe(backfill);

    expect(await importCsv(fullMonth)).toMatchObject({
      imported: 4,
      skipped: 7,
    });
  });
});

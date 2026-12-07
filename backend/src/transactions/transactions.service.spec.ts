import { NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { dateRangeFilter, TransactionsService } from './transactions.service';

describe('TransactionsService', () => {
  let service: TransactionsService;
  const mockPrisma = {
    transaction: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      count: jest.fn(),
      update: jest.fn(),
      aggregate: jest
        .fn()
        .mockResolvedValue({ _sum: { amount: null, myShare: null } }),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TransactionsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<TransactionsService>(TransactionsService);
  });

  it('findAll applies userId and pagination', async () => {
    mockPrisma.transaction.findMany.mockResolvedValue([]);
    mockPrisma.transaction.count.mockResolvedValue(0);
    await service.findAll('user-1', { page: 2, limit: 10 });
    expect(mockPrisma.transaction.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'user-1' },
        skip: 10,
        take: 10,
      }),
    );
  });

  it('findAll filters by accountId and date range', async () => {
    mockPrisma.transaction.findMany.mockResolvedValue([]);
    mockPrisma.transaction.count.mockResolvedValue(0);
    await service.findAll('user-1', {
      accountId: 'acc-1',
      fromDate: '2024-01-01',
      toDate: '2024-01-31',
    });
    expect(mockPrisma.transaction.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          userId: 'user-1',
          accountId: 'acc-1',
          // A date-only "to" covers that whole day.
          date: { gte: new Date('2024-01-01'), lt: new Date('2024-02-01') },
        },
      }),
    );
  });

  it('update throws when transaction not found', async () => {
    mockPrisma.transaction.findFirst.mockResolvedValue(null);
    await expect(
      service.update('user-1', 'tx-1', { notes: 'test' }),
    ).rejects.toThrow(NotFoundException);
  });
});

describe('dateRangeFilter', () => {
  it('treats a date-only "to" as the end of that day (UTC)', () => {
    expect(dateRangeFilter('2026-11-01', '2026-11-30')).toEqual({
      gte: new Date('2026-11-01T00:00:00Z'),
      lt: new Date('2026-12-01T00:00:00Z'),
    });
  });

  it('keeps an exact timestamp "to" inclusive', () => {
    expect(dateRangeFilter(undefined, '2026-11-30T23:59:59Z')).toEqual({
      lte: new Date('2026-11-30T23:59:59Z'),
    });
  });

  it('returns nothing without dates', () => {
    expect(dateRangeFilter()).toBeUndefined();
  });
});

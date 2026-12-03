import { BadRequestException, NotFoundException } from '@nestjs/common';
import { assertOwnCategory, findOneOrThrow } from './prisma-helpers';

describe('findOneOrThrow', () => {
  it('returns value when fn returns non-null', async () => {
    const result = await findOneOrThrow(() => Promise.resolve({ id: '1' }));
    expect(result).toEqual({ id: '1' });
  });

  it('throws NotFoundException when fn returns null', async () => {
    await expect(findOneOrThrow(() => Promise.resolve(null))).rejects.toThrow(
      NotFoundException,
    );
  });

  it('uses custom message', async () => {
    await expect(
      findOneOrThrow(() => Promise.resolve(null), 'Account not found'),
    ).rejects.toThrow('Account not found');
  });
});

describe('assertOwnCategory', () => {
  it("passes for the user's own category and scopes the lookup by user", async () => {
    const findFirst = jest.fn().mockResolvedValue({ id: 'c1' });
    await expect(
      assertOwnCategory({ category: { findFirst } } as never, 'u1', 'c1'),
    ).resolves.toBeUndefined();
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: 'c1', userId: 'u1' },
      select: { id: true },
    });
  });

  it('throws 400 for a category that is missing or belongs to someone else', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    await expect(
      assertOwnCategory({ category: { findFirst } } as never, 'u1', 'c2'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

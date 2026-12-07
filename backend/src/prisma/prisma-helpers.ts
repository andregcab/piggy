import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from './prisma.service';

/**
 * Awaits a function that returns T | null and throws NotFoundException if null.
 */
export async function findOneOrThrow<T>(
  fn: () => Promise<T | null>,
  message = 'Resource not found',
): Promise<T> {
  const result = await fn();
  if (!result) {
    throw new NotFoundException(message);
  }
  return result;
}

/**
 * Throws 400 unless the category exists and belongs to the user. Use before writing any
 * categoryId taken from a request body.
 */
export async function assertOwnCategory(
  prisma: Pick<PrismaService, 'category'>,
  userId: string,
  categoryId: string,
): Promise<void> {
  const found = await prisma.category.findFirst({
    where: { id: categoryId, userId },
    select: { id: true },
  });
  if (!found) {
    throw new BadRequestException('Category not found');
  }
}

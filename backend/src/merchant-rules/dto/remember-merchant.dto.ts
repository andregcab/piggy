import { IsBoolean, IsOptional, IsString } from 'class-validator';

export class RememberMerchantDto {
  /** The transaction whose merchant to remember. */
  @IsString()
  transactionId: string;

  @IsString()
  categoryId: string;

  /** Also file this merchant's uncategorized, non-omitted transactions under the category. */
  @IsOptional()
  @IsBoolean()
  applyToSimilar?: boolean;
}

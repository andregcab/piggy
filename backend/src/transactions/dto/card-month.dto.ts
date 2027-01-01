import { IsInt, IsNotEmpty, IsString, Min, Max } from 'class-validator';
import { YearMonthQueryDto } from '../../revenue/dto/year-month-query.dto';

export class CardMonthDto extends YearMonthQueryDto {
  @IsString()
  @IsNotEmpty()
  accountId: string;
}

export class SaveReconciliationDto extends CardMonthDto {
  @IsInt()
  @Min(0)
  @Max(2147483647)
  owedCents: number;
}

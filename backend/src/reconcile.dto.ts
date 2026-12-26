import { SourceType } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class TxInputDto {
  @IsEnum(SourceType)
  source: SourceType;

  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  externalRef: string;

  @IsInt()
  @Min(1)
  @Max(1_000_000_000)
  amountCents: number;

  @IsOptional()
  @IsString()
  @Length(3, 3)
  currency?: string;

  @IsDateString()
  bookedDate: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  description: string;
}

export class IngestDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => TxInputDto)
  items: TxInputDto[];
}

export class CreateRuleDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name: string;

  @IsInt()
  @Min(0)
  @Max(1_000_000)
  toleranceCents: number;

  @IsInt()
  @Min(0)
  @Max(90)
  dateWindowDays: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  minSimilarity?: number;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class PaginationQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;
}

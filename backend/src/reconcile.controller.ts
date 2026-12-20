import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { SourceType } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsArray, IsEnum, IsInt, IsNotEmpty, IsString, Min, ValidateNested } from 'class-validator';
import { ReconcileService } from './reconcile.service';

class TxInputDto {
  @IsEnum(SourceType) source: SourceType;
  @IsString() @IsNotEmpty() externalRef: string;
  @IsInt() @Min(1) amountCents: number;
  @IsString() @IsNotEmpty() bookedDate: string;
  @IsString() @IsNotEmpty() description: string;
}

class IngestDto {
  @IsArray() @ValidateNested({ each: true }) @Type(() => TxInputDto) items: TxInputDto[];
}

class ApproveDto {
  @IsString() @IsNotEmpty() approvedBy: string;
}

@Controller('reconcile')
export class ReconcileController {
  constructor(private readonly service: ReconcileService) {}

  @Get('overview')
  overview() {
    return this.service.getOverview();
  }

  @Post('ingest')
  ingest(@Body() dto: IngestDto) {
    return this.service.ingest(dto.items);
  }

  @Post('run')
  run() {
    return this.service.runReconciliation();
  }

  @Patch('exceptions/:id/approve')
  approve(@Param('id') id: string, @Body() dto: ApproveDto) {
    return this.service.approveException(id, dto.approvedBy);
  }
}

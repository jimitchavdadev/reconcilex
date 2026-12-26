import { Body, Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { Role } from '@prisma/client';
import { AuthenticatedRequest, JwtAuthGuard, Roles, RolesGuard } from './auth/auth.guard';
import { CreateRuleDto, IngestDto, PaginationQueryDto } from './reconcile.dto';
import { ReconcileQueueService } from './reconcile.queue';
import { ReconcileService } from './reconcile.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('reconcile')
export class ReconcileController {
  constructor(
    private readonly service: ReconcileService,
    private readonly queueService: ReconcileQueueService,
  ) {}

  @Roles(Role.ANALYST, Role.CONTROLLER, Role.ADMIN)
  @Get('overview')
  overview(@Query() query: PaginationQueryDto) {
    return this.service.getOverview(query.limit ?? 50, query.offset ?? 0);
  }

  @Roles(Role.ANALYST, Role.CONTROLLER, Role.ADMIN)
  @Post('ingest')
  ingest(@Body() dto: IngestDto) {
    return this.service.ingest(dto.items);
  }

  @Roles(Role.ANALYST, Role.CONTROLLER, Role.ADMIN)
  @Post('run')
  run() {
    return this.service.runReconciliation();
  }

  @Roles(Role.ANALYST, Role.CONTROLLER, Role.ADMIN)
  @Post('run-async')
  runAsync(@Req() req: AuthenticatedRequest) {
    return this.queueService.enqueueRun(req.user!.email);
  }

  @Roles(Role.ANALYST, Role.CONTROLLER, Role.ADMIN)
  @Get('jobs/:id')
  jobStatus(@Param('id') id: string) {
    return this.queueService.getJobStatus(id);
  }

  @Roles(Role.CONTROLLER, Role.ADMIN)
  @Patch('exceptions/:id/approve')
  approve(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.service.approveException(id, {
      id: req.user!.sub,
      email: req.user!.email,
    });
  }

  @Roles(Role.ANALYST, Role.CONTROLLER, Role.ADMIN)
  @Get('rules')
  rules() {
    return this.service.listRules();
  }

  @Roles(Role.CONTROLLER, Role.ADMIN)
  @Post('rules')
  createRule(@Body() dto: CreateRuleDto) {
    return this.service.createRule(dto);
  }

  @Roles(Role.CONTROLLER, Role.ADMIN)
  @Patch('rules/:id/activate')
  activateRule(@Param('id') id: string) {
    return this.service.activateRule(id);
  }
}

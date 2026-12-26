import { InjectQueue, Processor, WorkerHost } from '@nestjs/bullmq';
import { Injectable, NotFoundException } from '@nestjs/common';
import { Job, Queue } from 'bullmq';
import { ReconcileService } from './reconcile.service';

export const RECONCILE_QUEUE = 'reconcile';

@Processor(RECONCILE_QUEUE)
export class ReconcileProcessor extends WorkerHost {
  constructor(private readonly reconcileService: ReconcileService) {
    super();
  }

  async process(job: Job<{ requestedBy: string }>) {
    if (job.name === 'run-reconciliation') {
      return this.reconcileService.runReconciliation();
    }
    return { ignored: true };
  }
}

@Injectable()
export class ReconcileQueueService {
  constructor(@InjectQueue(RECONCILE_QUEUE) private readonly queue: Queue) {}

  async enqueueRun(requestedBy: string) {
    const job = await this.queue.add(
      'run-reconciliation',
      { requestedBy },
      { removeOnComplete: 50, removeOnFail: 50 },
    );
    return { jobId: job.id, status: 'queued' };
  }

  async getJobStatus(jobId: string) {
    const job = await this.queue.getJob(jobId);
    if (!job) throw new NotFoundException('Reconciliation job not found');
    const state = await job.getState();
    return {
      jobId: job.id,
      state,
      result: job.returnvalue ?? null,
      failedReason: job.failedReason ?? null,
    };
  }
}

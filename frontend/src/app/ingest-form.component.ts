import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Output, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IngestItem, SourceType } from './models';
import { ReconcileApiService } from './reconcile.service';

@Component({
  selector: 'app-ingest-form',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <section class="card" style="margin-bottom:16px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px;">
        <h2 style="margin:0;font-size:16px;">Ingest Transactions</h2>
        <button type="button" class="btn-outline" (click)="bulkMode.set(!bulkMode())">
          {{ bulkMode() ? 'Single Entry Mode' : 'CSV / JSON Bulk Mode' }}
        </button>
      </div>

      <div *ngIf="error()" class="banner-err"><span>{{ error() }}</span></div>
      <div *ngIf="success()" class="banner-ok"><span>{{ success() }}</span></div>

      <form *ngIf="!bulkMode()" (ngSubmit)="submitSingle()">
        <div class="form-grid">
          <select name="source" [(ngModel)]="source">
            <option value="BANK_STATEMENT">BANK_STATEMENT</option>
            <option value="PROCESSOR">PROCESSOR</option>
            <option value="INVOICE">INVOICE</option>
            <option value="LEDGER">LEDGER</option>
          </select>
          <input name="externalRef" [(ngModel)]="externalRef" placeholder="External Ref (e.g. TX-3001)" required />
          <input name="amountCents" type="number" [(ngModel)]="amountCents" min="1" placeholder="Amount (cents)" required />
          <input name="bookedDate" type="date" [(ngModel)]="bookedDate" required />
          <input name="description" [(ngModel)]="description" placeholder="Counterparty / description" required />
        </div>
        <button class="btn" type="submit" [disabled]="submitting()" style="margin-top:10px;">
          {{ submitting() ? 'Ingesting...' : 'Ingest Transaction' }}
        </button>
      </form>

      <div *ngIf="bulkMode()">
        <textarea
          name="bulkText"
          rows="4"
          [(ngModel)]="bulkText"
          placeholder="Paste JSON array or CSV lines: source,externalRef,amountCents,bookedDate,description"
        ></textarea>
        <button class="btn" type="button" [disabled]="submitting()" (click)="submitBulk()" style="margin-top:8px;">
          {{ submitting() ? 'Ingesting...' : 'Ingest Batch' }}
        </button>
      </div>
    </section>
  `,
})
export class IngestFormComponent {
  private readonly api = inject(ReconcileApiService);
  @Output() ingested = new EventEmitter<void>();

  bulkMode = signal(false);
  submitting = signal(false);
  error = signal<string | null>(null);
  success = signal<string | null>(null);

  source: SourceType = 'BANK_STATEMENT';
  externalRef = '';
  amountCents = 10000;
  bookedDate = new Date().toISOString().slice(0, 10);
  description = '';
  bulkText = '';

  submitSingle() {
    this.error.set(null);
    this.success.set(null);
    if (!this.externalRef.trim() || !this.description.trim() || !this.bookedDate || this.amountCents < 1) {
      this.error.set('All transaction fields are required and amount must be positive.');
      return;
    }
    const item: IngestItem = {
      source: this.source,
      externalRef: this.externalRef.trim(),
      amountCents: Number(this.amountCents),
      currency: 'USD',
      bookedDate: `${this.bookedDate}T00:00:00Z`,
      description: this.description.trim(),
    };
    this.sendBatch([item]);
  }

  submitBulk() {
    this.error.set(null);
    this.success.set(null);
    try {
      const items = this.parseBulk(this.bulkText);
      if (items.length === 0) {
        this.error.set('Provide at least one CSV line or JSON item.');
        return;
      }
      this.sendBatch(items);
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Invalid bulk input.');
    }
  }

  private parseBulk(raw: string): IngestItem[] {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith('[')) {
      return JSON.parse(trimmed) as IngestItem[];
    }
    return trimmed
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.toLowerCase().startsWith('source,'))
      .map((line) => {
        const [source, externalRef, amountStr, bookedDate, ...descParts] = line.split(',');
        const amountCents = Number(amountStr);
        if (!source || !externalRef || !Number.isInteger(amountCents) || !bookedDate || descParts.length === 0) {
          throw new Error(`Invalid CSV row: ${line}`);
        }
        return {
          source: source.trim() as SourceType,
          externalRef: externalRef.trim(),
          amountCents,
          currency: 'USD',
          bookedDate: bookedDate.includes('T') ? bookedDate.trim() : `${bookedDate.trim()}T00:00:00Z`,
          description: descParts.join(',').trim(),
        };
      });
  }

  private sendBatch(items: IngestItem[]) {
    this.submitting.set(true);
    this.api.ingest(items).subscribe({
      next: (res) => {
        this.submitting.set(false);
        this.success.set(`Ingested ${res.ingested} transaction(s)${res.skipped ? `, skipped ${res.skipped} duplicate(s)` : ''}.`);
        this.externalRef = '';
        this.description = '';
        this.bulkText = '';
        this.ingested.emit();
      },
      error: (err) => {
        this.submitting.set(false);
        const msg = err?.error?.message;
        this.error.set(Array.isArray(msg) ? msg.join('; ') : msg ?? 'Ingestion failed.');
      },
    });
  }
}

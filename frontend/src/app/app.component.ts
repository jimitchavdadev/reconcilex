import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

interface Overview {
  report: { totalTransactions: number; matchedCount: number; openExceptions: number; matchRatePct: number };
  transactions: Array<{ id: string; source: string; externalRef: string; amountCents: number; description: string; status: string }>;
  exceptions: Array<{ id: string; txId: string; reason: string; status: string; approvedBy?: string }>;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div style="max-width:1180px;margin:0 auto;padding:24px;">
      <header style="display:flex;justify-content:space-between;align-items:center;margin-bottom:20px;">
        <div>
          <h1 style="margin:0;font-size:24px;">ReconcileX Automated Financial Reconciliation</h1>
          <p style="margin:4px 0 0;color:#475569;font-size:13px;">Bank, Processor, Invoice &amp; Ledger Matching · Exception Queues · Approvals</p>
        </div>
        <button class="btn" (click)="runEngine()">Run Reconciliation Engine</button>
      </header>

      <section *ngIf="data()" style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:18px;">
        <div class="card"><div style="font-size:11px;color:#64748b;">MATCH RATE</div><div style="font-size:22px;font-weight:700;color:#0f766e;">{{ data()!.report.matchRatePct }}%</div></div>
        <div class="card"><div style="font-size:11px;color:#64748b;">TRANSACTIONS</div><div style="font-size:22px;font-weight:700;">{{ data()!.report.totalTransactions }}</div></div>
        <div class="card"><div style="font-size:11px;color:#64748b;">MATCHED PAIRS</div><div style="font-size:22px;font-weight:700;">{{ data()!.report.matchedCount }}</div></div>
        <div class="card"><div style="font-size:11px;color:#64748b;">OPEN EXCEPTIONS</div><div style="font-size:22px;font-weight:700;color:#be123c;">{{ data()!.report.openExceptions }}</div></div>
      </section>

      <div *ngIf="data()" style="display:grid;grid-template-columns:1fr 1fr;gap:16px;">
        <section class="card">
          <h2 style="margin-top:0;font-size:16px;">Ingested Transactions ({{ data()!.transactions.length }})</h2>
          <div *ngFor="let t of data()!.transactions" style="display:flex;justify-content:space-between;padding:8px 0;border-bottom:1px solid #f1f5f9;font-size:13px;">
            <div><strong>{{ t.externalRef }}</strong> ({{ t.source }})<div style="font-size:11px;color:#64748b;">{{ t.description }}</div></div>
            <div style="text-align:right;"><strong>\${{ (t.amountCents / 100).toFixed(2) }}</strong><div style="font-size:11px;">{{ t.status }}</div></div>
          </div>
        </section>

        <section class="card">
          <h2 style="margin-top:0;font-size:16px;">Exception Queue ({{ data()!.exceptions.length }})</h2>
          <div *ngFor="let e of data()!.exceptions" style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid #f1f5f9;font-size:13px;">
            <div><strong>{{ e.reason }}</strong><div style="font-size:11px;color:#64748b;">Status: {{ e.status }}</div></div>
            <button *ngIf="e.status === 'OPEN'" class="btn-outline" (click)="approve(e.id)">Approve</button>
          </div>
        </section>
      </div>
    </div>
  `,
})
export class AppComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly api = 'http://127.0.0.1:14206/api/reconcile';
  data = signal<Overview | null>(null);

  ngOnInit() {
    this.load();
  }

  load() {
    this.http.get<Overview>(`${this.api}/overview`).subscribe((res) => this.data.set(res));
  }

  runEngine() {
    this.http.post(`${this.api}/run`, {}).subscribe(() => this.load());
  }

  approve(id: string) {
    this.http.patch(`${this.api}/exceptions/${id}/approve`, { approvedBy: 'controller@reconcilex.local' }).subscribe(() => this.load());
  }
}

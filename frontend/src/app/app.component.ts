import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { AuthService } from './auth.service';
import { IngestFormComponent } from './ingest-form.component';
import { LoginComponent } from './login.component';
import { Overview } from './models';
import { ReconcileApiService } from './reconcile.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, LoginComponent, IngestFormComponent],
  template: `
    <div class="shell">
      <header class="header">
        <div>
          <h1 style="margin:0;font-size:22px;">ReconcileX Automated Financial Reconciliation</h1>
          <p style="margin:4px 0 0;color:#475569;font-size:13px;">Bank, Processor, Invoice &amp; Ledger Matching · Exception Queues · Approvals</p>
        </div>
        <div *ngIf="auth.user() as user" class="header-actions">
          <span class="badge">{{ user.name }} · {{ user.role }}</span>
          <button class="btn" [disabled]="running()" (click)="runEngine()">
            {{ running() ? 'Running...' : 'Run Reconciliation Engine' }}
          </button>
          <button class="btn-outline" [disabled]="loading()" (click)="load()">Refresh</button>
          <button class="btn-outline" (click)="logout()">Sign Out</button>
        </div>
      </header>

      <app-login *ngIf="!auth.token()" (loggedIn)="load()"></app-login>

      <ng-container *ngIf="auth.token()">
        <div *ngIf="error()" class="banner-err">
          <span>{{ error() }}</span>
          <button class="btn-outline" (click)="error.set(null)">Dismiss</button>
        </div>
        <div *ngIf="notice()" class="banner-ok">
          <span>{{ notice() }}</span>
          <button class="btn-outline" (click)="notice.set(null)">Dismiss</button>
        </div>

        <section *ngIf="data() as d" class="kpi-grid">
          <div class="card"><div style="font-size:11px;color:#64748b;">MATCH RATE</div><div style="font-size:22px;font-weight:700;color:#0f766e;">{{ d.report.matchRatePct }}%</div></div>
          <div class="card"><div style="font-size:11px;color:#64748b;">TRANSACTIONS</div><div style="font-size:22px;font-weight:700;">{{ d.report.totalTransactions }}</div></div>
          <div class="card"><div style="font-size:11px;color:#64748b;">MATCHED PAIRS</div><div style="font-size:22px;font-weight:700;">{{ d.report.matchedCount }}</div></div>
          <div class="card"><div style="font-size:11px;color:#64748b;">OPEN EXCEPTIONS</div><div style="font-size:22px;font-weight:700;color:#be123c;">{{ d.report.openExceptions }}</div></div>
        </section>

        <section *ngIf="data() as d" class="source-grid">
          <div *ngFor="let s of d.sourceBreakdown" class="card">
            <div style="font-size:11px;color:#64748b;">{{ s.source }}</div>
            <div style="font-size:16px;font-weight:700;">{{ s.count }} tx · \${{ (s.totalCents / 100).toFixed(2) }}</div>
          </div>
        </section>

        <app-ingest-form (ingested)="load()"></app-ingest-form>

        <div *ngIf="data() as d" class="two-col">
          <section class="card">
            <h2 style="margin-top:0;font-size:16px;">Ingested Transactions ({{ d.transactions.length }})</h2>
            <div *ngIf="d.transactions.length === 0" class="empty">No transactions ingested yet.</div>
            <div *ngFor="let t of d.transactions" class="row-item">
              <div><strong>{{ t.externalRef }}</strong> ({{ t.source }})<div style="font-size:11px;color:#64748b;">{{ t.description }}</div></div>
              <div style="text-align:right;"><strong>\${{ (t.amountCents / 100).toFixed(2) }}</strong><div style="font-size:11px;">{{ t.status }}</div></div>
            </div>
          </section>

          <section class="card">
            <h2 style="margin-top:0;font-size:16px;">Exception Queue ({{ d.exceptions.length }})</h2>
            <div *ngIf="d.exceptions.length === 0" class="empty">No exceptions in queue.</div>
            <div *ngFor="let e of d.exceptions" class="row-item">
              <div>
                <strong>{{ e.reason }}</strong>
                <div style="font-size:11px;color:#64748b;">Status: {{ e.status }}<span *ngIf="e.approvedBy"> · Approved by {{ e.approvedBy }}</span></div>
              </div>
              <button *ngIf="e.status === 'OPEN' && canApprove()" class="btn-outline" [disabled]="approvingId() === e.id" (click)="approve(e.id)">
                {{ approvingId() === e.id ? 'Approving...' : 'Approve' }}
              </button>
            </div>
          </section>
        </div>

        <div *ngIf="data() as d" class="two-col">
          <section class="card">
            <h2 style="margin-top:0;font-size:16px;">Matched Pairs ({{ d.matches.length }})</h2>
            <div *ngIf="d.matches.length === 0" class="empty">No matched pairs yet.</div>
            <div *ngFor="let m of d.matches" class="row-item">
              <div><strong>{{ m.matchType }}</strong><div style="font-size:11px;color:#64748b;">{{ m.leftTxId.slice(0, 8) }} ↔ {{ m.rightTxId.slice(0, 8) }}</div></div>
              <div style="text-align:right;">Variance: \${{ (m.varianceCents / 100).toFixed(2) }}<div style="font-size:11px;color:#64748b;">Similarity: {{ (m.similarityScore * 100).toFixed(0) }}%</div></div>
            </div>
          </section>

          <section class="card">
            <h2 style="margin-top:0;font-size:16px;">Reconciliation Rules ({{ d.rules.length }})</h2>
            <div *ngIf="d.rules.length === 0" class="empty">No rules configured.</div>
            <div *ngFor="let r of d.rules" class="row-item">
              <div><strong>{{ r.name }}</strong><div style="font-size:11px;color:#64748b;">Tolerance: \${{ (r.toleranceCents / 100).toFixed(2) }} · Window: {{ r.dateWindowDays }}d · Min Sim: {{ (r.minSimilarity * 100).toFixed(0) }}%</div></div>
              <span class="badge">{{ r.active ? 'ACTIVE' : 'INACTIVE' }}</span>
            </div>
          </section>
        </div>
      </ng-container>
    </div>
  `,
})
export class AppComponent implements OnInit {
  readonly auth = inject(AuthService);
  private readonly api = inject(ReconcileApiService);

  data = signal<Overview | null>(null);
  loading = signal(false);
  running = signal(false);
  approvingId = signal<string | null>(null);
  error = signal<string | null>(null);
  notice = signal<string | null>(null);

  ngOnInit() {
    if (this.auth.token()) this.load();
  }

  canApprove(): boolean {
    const role = this.auth.user()?.role;
    return role === 'CONTROLLER' || role === 'ADMIN';
  }

  load() {
    this.loading.set(true);
    this.error.set(null);
    this.api.getOverview().subscribe({
      next: (res) => {
        this.loading.set(false);
        this.data.set(res);
      },
      error: (err) => {
        this.loading.set(false);
        if (err?.status === 401) {
          this.auth.logout();
          return;
        }
        this.error.set(err?.error?.message ?? 'Failed to load reconciliation overview.');
      },
    });
  }

  runEngine() {
    this.running.set(true);
    this.error.set(null);
    this.api.runEngine().subscribe({
      next: (res) => {
        this.running.set(false);
        this.notice.set(`Reconciliation finished: ${res.matchedPairs} matched, ${res.exceptionsCreated} exception(s).`);
        this.load();
      },
      error: (err) => {
        this.running.set(false);
        this.error.set(err?.error?.message ?? 'Failed to run reconciliation engine.');
      },
    });
  }

  approve(id: string) {
    this.approvingId.set(id);
    this.error.set(null);
    this.api.approveException(id).subscribe({
      next: () => {
        this.approvingId.set(null);
        this.notice.set('Exception approved and transaction resolved.');
        this.load();
      },
      error: (err) => {
        this.approvingId.set(null);
        this.error.set(err?.error?.message ?? 'Failed to approve exception.');
      },
    });
  }

  logout() {
    this.auth.logout();
    this.data.set(null);
    this.error.set(null);
    this.notice.set(null);
  }
}

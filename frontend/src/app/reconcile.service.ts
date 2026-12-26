import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { resolveApiBaseUrl } from './api.config';
import { AuthService } from './auth.service';
import { IngestItem, Overview } from './models';

@Injectable({ providedIn: 'root' })
export class ReconcileApiService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly base = `${resolveApiBaseUrl()}/reconcile`;

  getOverview() {
    return this.http.get<Overview>(`${this.base}/overview`, { headers: this.auth.authHeaders() });
  }

  ingest(items: IngestItem[]) {
    return this.http.post<{ ingested: number; skipped: number }>(
      `${this.base}/ingest`,
      { items },
      { headers: this.auth.authHeaders() },
    );
  }

  runEngine() {
    return this.http.post<{ matchedPairs: number; exceptionsCreated: number }>(
      `${this.base}/run`,
      {},
      { headers: this.auth.authHeaders() },
    );
  }

  approveException(id: string) {
    return this.http.patch(
      `${this.base}/exceptions/${id}/approve`,
      {},
      { headers: this.auth.authHeaders() },
    );
  }

  activateRule(id: string) {
    return this.http.patch(`${this.base}/rules/${id}/activate`, {}, { headers: this.auth.authHeaders() });
  }
}

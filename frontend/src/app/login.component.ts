import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Output, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from './auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div style="max-width:420px;margin:48px auto;">
      <div class="card">
        <h2 style="margin:0 0 6px;font-size:20px;">Sign in to ReconcileX</h2>
        <p style="margin:0 0 16px;color:#64748b;font-size:13px;">
          Authenticate with your Analyst, Controller, or Admin account.
        </p>
        <div *ngIf="error()" class="banner-err">
          <span>{{ error() }}</span>
        </div>
        <form (ngSubmit)="submit()">
          <label style="display:block;font-size:12px;font-weight:600;margin-bottom:4px;">Email</label>
          <input name="email" type="email" [(ngModel)]="email" placeholder="controller@reconcilex.local" required />
          <label style="display:block;font-size:12px;font-weight:600;margin:8px 0 4px;">Password</label>
          <input name="password" type="password" [(ngModel)]="password" placeholder="Enter password" required />
          <button class="btn" type="submit" [disabled]="loading()" style="width:100%;margin-top:12px;">
            {{ loading() ? 'Signing in...' : 'Sign In' }}
          </button>
        </form>
        <div style="margin-top:14px;padding-top:12px;border-top:1px solid #f1f5f9;font-size:12px;color:#64748b;">
          Seeded accounts: <code>analyst&#64;reconcilex.local</code>, <code>controller&#64;reconcilex.local</code>,
          <code>admin&#64;reconcilex.local</code>
        </div>
      </div>
    </div>
  `,
})
export class LoginComponent {
  private readonly auth = inject(AuthService);
  @Output() loggedIn = new EventEmitter<void>();

  email = '';
  password = '';
  loading = signal(false);
  error = signal<string | null>(null);

  submit() {
    if (!this.email.trim() || !this.password) {
      this.error.set('Email and password are required.');
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    this.auth.login(this.email.trim(), this.password).subscribe({
      next: () => {
        this.loading.set(false);
        this.loggedIn.emit();
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(err?.error?.message ?? 'Authentication failed.');
      },
    });
  }
}

import { expect, test } from '@playwright/test';

test.describe('ReconcileX E2E', () => {
  test('1. invalid login displays error banner and prevents unauthenticated access', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (e) => pageErrors.push(e.message));

    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Sign in to ReconcileX' })).toBeVisible();

    await page.locator('input[name="email"]').fill('analyst@reconcilex.local');
    await page.locator('input[name="password"]').fill('WrongPassword!');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page.getByText('Invalid email or password')).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test('2. RBAC, UI ingestion, reconciliation, approval persistence & responsive layout', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(e.message));

    await page.goto('/');
    await page.locator('input[name="email"]').fill('analyst@reconcilex.local');
    await page.locator('input[name="password"]').fill('AnalystPass123!');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page.getByText('Reconciliation Analyst · ANALYST')).toBeVisible();
    await expect(page.getByText('MATCH RATE')).toBeVisible();
    await expect(page.getByRole('heading', { name: /Matched Pairs/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Reconciliation Rules/ })).toBeVisible();

    await expect(page.getByRole('button', { name: 'Approve' })).toHaveCount(0);

    await page.getByRole('button', { name: 'Ingest Transaction' }).click();
    await expect(page.getByText('All transaction fields are required')).toBeVisible();

    await page.locator('select[name="source"]').selectOption('BANK_STATEMENT');
    await page.locator('input[name="externalRef"]').fill('PW-MATCH-1');
    await page.locator('input[name="amountCents"]').fill('42000');
    await page.locator('input[name="description"]').fill('Playwright Acme Payout');
    await page.getByRole('button', { name: 'Ingest Transaction' }).click();
    await expect(page.getByText('Ingested 1 transaction(s)')).toBeVisible();

    await page.locator('select[name="source"]').selectOption('LEDGER');
    await page.locator('input[name="externalRef"]').fill('PW-MATCH-1');
    await page.locator('input[name="amountCents"]').fill('42000');
    await page.locator('input[name="description"]').fill('Playwright Acme Payout');
    await page.getByRole('button', { name: 'Ingest Transaction' }).click();
    await expect(page.getByText('Ingested 1 transaction(s)')).toBeVisible();

    await page.locator('select[name="source"]').selectOption('BANK_STATEMENT');
    await page.locator('input[name="externalRef"]').fill('PW-EXC-1');
    await page.locator('input[name="amountCents"]').fill('77700');
    await page.locator('input[name="description"]').fill('Playwright Unmatched Wire');
    await page.getByRole('button', { name: 'Ingest Transaction' }).click();
    await expect(page.getByText('Ingested 1 transaction(s)')).toBeVisible();

    await page.getByRole('button', { name: 'Run Reconciliation Engine' }).click();
    await expect(page.getByText(/Reconciliation finished:/)).toBeVisible();

    await page.getByRole('button', { name: 'Sign Out' }).click();
    await page.locator('input[name="email"]').fill('controller@reconcilex.local');
    await page.locator('input[name="password"]').fill('ControllerPass123!');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page.getByText('Finance Controller · CONTROLLER')).toBeVisible();

    const approveBtn = page.getByRole('button', { name: 'Approve' }).first();
    await expect(approveBtn).toBeVisible();
    await approveBtn.click();
    await expect(page.getByText('Exception approved and transaction resolved.')).toBeVisible();
    await expect(page.getByText(/Approved by controller@reconcilex\.local/).first()).toBeVisible();

    await page.reload();
    await expect(page.getByText(/Approved by controller@reconcilex\.local/).first()).toBeVisible();

    for (const vp of [
      { name: 'desktop', width: 1440, height: 900 },
      { name: 'tablet', width: 768, height: 1024 },
      { name: 'mobile', width: 375, height: 812 },
    ]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.waitForTimeout(150);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      expect(overflow).toBe(false);
      await page.screenshot({ path: `../test-results/${vp.name}.png`, fullPage: false });
    }

    expect(errors).toEqual([]);
  });
});

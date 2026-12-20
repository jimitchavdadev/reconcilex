import { expect, test } from '@playwright/test';

test('ReconcileX dashboard loads and runs reconciliation engine', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'ReconcileX Automated Financial Reconciliation' })).toBeVisible();
  await page.getByRole('button', { name: 'Run Reconciliation Engine' }).click();
  await expect(page.getByText('MATCH RATE')).toBeVisible();
});

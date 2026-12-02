import { expect, test } from '@playwright/test';

const MOCK_SENDER_ADDRESS =
  'GDC5RYRCLPU7RSNNXXHXNUQAYEU4QLZVKTWHUOXCJAA2L7KIK5ZSELXV';

test.describe('SendHome Core Remittance Flow Smoke Test', () => {
  test('renders landing fee comparison, connects mocked wallet, and navigates sender & beneficiary views', async ({
    page,
  }) => {
    await page.addInitScript((addr) => {
      (window as unknown as Record<string, unknown>).__SENDHOME_MOCK_WALLET__ = {
        address: addr,
        signTransaction: async (xdr: string) => ({ signedTxXdr: xdr }),
      };
    }, MOCK_SENDER_ADDRESS);

    // 1. Landing page & Fee Comparison Widget
    await page.goto('/');
    await expect(page.getByTestId('network-badge')).toContainText('Stellar Testnet');
    await expect(
      page.getByRole('heading', { name: /Remittance Fee & Speed Comparison/i }),
    ).toBeVisible();
    await expect(page.getByText(/SendHome \(Stellar \+ Anchor\)/i)).toBeVisible();

    // 2. Connect mocked wallet
    await page.getByTestId('connect-wallet-btn').click();
    await expect(page.getByTestId('connected-address')).toContainText('GDC5R');

    // 3. Sender Dashboard: verify create vault, anchor deposit button, and earmark panel
    await page.goto('/sender');
    await expect(
      page.getByRole('heading', { name: 'Sender Dashboard' }),
    ).toBeVisible();
    await expect(page.getByTestId('fund-anchor-btn')).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Create Family Vault' }),
    ).toBeVisible();
    await expect(
      page.getByRole('heading', { name: 'Payee Earmarks' }),
    ).toBeVisible();

    // 4. Mobile-first Beneficiary view
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/beneficiary');
    await expect(
      page.getByRole('heading', { name: 'Beneficiary Home' }),
    ).toBeVisible();
  });
});

import { expect, openSettled, test } from './fixtures';

test.beforeEach(async ({ page }) => {
  await openSettled(page, '/');
});

test('keeps Print and Download visible but disabled until labels exist', async ({ page }) => {
  await expect(page.getByText('No labels yet')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Print' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Download PDF' })).toBeDisabled();
});

test('settings dropdowns work from the keyboard', async ({ page }) => {
  const size = page.getByRole('combobox', { name: 'Label Size' });
  await size.focus();
  await page.keyboard.press('ArrowDown');
  await expect(size).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('option', { name: '4 × 6 in' })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(size).toHaveAttribute('aria-expanded', 'false');
  await expect(size).toHaveText('4 × 4 in');
  await page.keyboard.press('End');
  await page.keyboard.press('Escape');
  await expect(size).toHaveText('4 × 4 in');
  await expect(size).toBeFocused();
});

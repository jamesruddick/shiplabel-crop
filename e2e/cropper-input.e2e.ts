import { expect, openSettled, test } from './fixtures';
import { LETTER_LABELS_PDF } from './label-pdf';

test.beforeEach(async ({ page }) => {
  await openSettled(page, '/');
});

test('keeps Print and Download visible but disabled until labels exist', async ({ page }) => {
  await expect(page.getByText('No labels yet')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Print' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Download PDF' })).toBeDisabled();
});

test('pastes a PDF from the clipboard with the Paste button', async ({ page }) => {
  const bytes = [...LETTER_LABELS_PDF];
  await page.evaluate(data => {
    const blob = new Blob([new Uint8Array(data)], { type: 'application/pdf' });
    const item = { types: ['application/pdf'], getType: async () => blob };
    Object.defineProperty(navigator, 'clipboard', { value: { read: async () => [item] } });
  }, bytes);
  await page.getByRole('button', { name: 'Paste', exact: true }).click();
  await expect(page.getByText('Found 3 labels.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download PDF' })).toBeEnabled();
});

test('explains when the clipboard has no label', async ({ page }) => {
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', { value: { read: async () => [{ types: ['text/plain'], getType: async () => new Blob() }] } });
  });
  await page.getByRole('button', { name: 'Paste', exact: true }).click();
  await expect(page.getByText('There is no PDF or image on your clipboard.', { exact: false })).toBeVisible();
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

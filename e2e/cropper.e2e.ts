import { readFile } from 'node:fs/promises';
import { expect, openSettled, test } from './fixtures';
import { LETTER_LABELS_PDF } from './label-pdf';

test.beforeEach(async ({ page }) => {
  await openSettled(page, '/');
  await page.getByLabel('Drop Label PDFs or Images Here').setInputFiles({ name: 'labels.pdf', mimeType: 'application/pdf', buffer: LETTER_LABELS_PDF });
  await expect(page.getByText('Found 3 labels.')).toBeVisible();
});

test('finds every label in a multi-page PDF and previews each result', async ({ page }) => {
  await expect(page.getByRole('img', { name: /as it will print/ })).toHaveCount(3);
  await expect(page.getByText('labels.pdf, page 2')).toHaveCount(2);
});

test('downloads one vector PDF with a 4x6 page per label', async ({ page }) => {
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download PDF' }).click()]);
  expect(download.suggestedFilename()).toBe('labels-4x6.pdf');
  const bytes = await readFile((await download.path()) ?? '', 'latin1');
  expect(bytes.startsWith('%PDF')).toBe(true);
  expect(bytes.match(/\/Type \/Page\b/g)).toHaveLength(3);
  expect(bytes).toContain('/MediaBox [ 0 0 288 432 ]');
  await expect(page.getByText('Downloaded labels-4x6.pdf with 3 labels.')).toBeVisible();
});

test('prints through the print dialog, or downloads the PDF where the browser cannot', async ({ page }) => {
  await page.evaluate(() => {
    const calls = { count: 0 };
    Object.assign(window, { printCalls: calls });
    new MutationObserver(() => {
      const frame = document.querySelector<HTMLIFrameElement>('iframe[title="Labels for Printing"]');
      frame?.addEventListener('load', () => {
        if (frame.contentWindow) frame.contentWindow.print = () => calls.count++;
      });
    }).observe(document.body, { childList: true });
  });
  await page.getByRole('button', { name: 'Print' }).click();
  const outcome = page.getByText(/Print dialog opened\.|was downloaded instead\./);
  await expect(outcome).toBeVisible({ timeout: 15_000 });
  await expect(outcome).toContainText('Print at 100% scale on 4 × 6 in paper.');
  const printed = await page.evaluate(() => (window as unknown as { printCalls: { count: number } }).printCalls.count);
  if ((await outcome.textContent())?.startsWith('Print dialog')) expect(printed).toBe(1);
  await expect(page.getByRole('button', { name: 'Print' })).not.toHaveAttribute('aria-disabled');
});

test('downloads PNG images as a zip', async ({ page }) => {
  await page.getByRole('combobox', { name: 'Download As' }).click();
  await page.getByRole('option', { name: 'PNG Images (300 DPI)' }).click();
  await expect(page.getByRole('combobox', { name: 'Download As' })).toHaveText('PNG Images (300 DPI)');
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download PNG' }).click()]);
  expect(download.suggestedFilename()).toBe('labels-4x6.zip');
});

test('removes, duplicates and clears labels', async ({ page }) => {
  const cards = page.getByRole('listitem').filter({ has: page.getByRole('img', { name: /as it will print/ }) });
  await cards.first().getByRole('button', { name: 'Remove' }).click();
  await expect(cards).toHaveCount(2);
  await cards.first().getByRole('button', { name: 'Duplicate' }).click();
  await expect(cards).toHaveCount(3);
  await page.getByRole('button', { name: 'Clear All' }).click();
  await expect(cards).toHaveCount(0);
  await expect(page.getByText('All labels cleared.')).toBeVisible();
});

test('moves the crop box with the keyboard', async ({ page }) => {
  const box = page.getByRole('group', { name: 'Label 1 crop area' });
  const before = await box.locator('rect').first().getAttribute('x');
  await box.focus();
  await page.keyboard.press('ArrowRight');
  await expect(box.locator('rect').first()).not.toHaveAttribute('x', before ?? '');
});

test('passes WCAG 2.2 AA checks with labels loaded', async ({ page }) => {
  const { default: AxeBuilder } = await import('@axe-core/playwright');
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`)).toEqual([]);
});

test('asks before leaving the page with labels loaded', async ({ page }) => {
  page.once('dialog', dialog => dialog.dismiss());
  await page.getByRole('link', { name: /^FedEx/ }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('img', { name: /as it will print/ })).toHaveCount(3);

  page.once('dialog', dialog => {
    expect(dialog.message()).toBe('Leave this page? Your labels will be cleared.');
    return dialog.accept();
  });
  await page.getByRole('link', { name: /^FedEx/ }).click();
  await expect(page).toHaveURL(/\/crop\/fedex$/);
});

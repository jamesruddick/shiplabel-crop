import { expect, openSettled, test } from './fixtures';
import { LETTER_LABELS_PDF } from './label-pdf';

test('the skip link is the first tab stop and lands on the main content', async ({ page }) => {
  await openSettled(page, '/');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to Content' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
});

test('asks before leaving the page with labels loaded', async ({ page }) => {
  await openSettled(page, '/no-such-page');
  await page.getByRole('link', { name: 'Crop Labels' }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.getByLabel('Drop Label PDFs or Images Here').setInputFiles({ name: 'labels.pdf', mimeType: 'application/pdf', buffer: LETTER_LABELS_PDF });
  await expect(page.getByText('Found 3 labels.')).toBeVisible();

  const [first] = await Promise.all([page.waitForEvent('dialog'), page.goBack()]);
  await first.dismiss();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('img', { name: /as it will print/ })).toHaveCount(3);

  page.once('dialog', dialog => {
    expect(dialog.message()).toBe('Leave this page? Your labels will be cleared.');
    return dialog.accept();
  });
  await page.goBack();
  await expect(page).toHaveURL(/\/no-such-page$/);
});

test('an unknown URL renders the not-found page and links home', async ({ page }) => {
  await openSettled(page, '/no-such-page');
  await expect(page.getByRole('heading', { level: 1, name: 'Page Not Found' })).toBeVisible();
  await page.getByRole('link', { name: 'Crop Labels' }).click();
  await expect(page).toHaveURL(/\/$/);
});

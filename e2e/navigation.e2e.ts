import { expect, openSettled, test } from './fixtures';

test('the skip link is the first tab stop and lands on the main content', async ({ page }) => {
  await openSettled(page, '/');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to Content' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
});

test('carrier links open their own cropper page', async ({ page }) => {
  await openSettled(page, '/');
  await page.getByRole('link', { name: 'FedEx Labels' }).click();
  await expect(page).toHaveURL(/\/crop\/fedex$/);
  await expect(page.getByRole('heading', { level: 1, name: 'FedEx Label Cropper' })).toBeVisible();
  await expect(page).toHaveTitle(/FedEx/);
});

test('an unknown URL renders the not-found page and links home', async ({ page }) => {
  await openSettled(page, '/no-such-page');
  await expect(page.getByRole('heading', { level: 1, name: 'Page Not Found' })).toBeVisible();
  await page.getByRole('link', { name: 'Crop Labels' }).click();
  await expect(page).toHaveURL(/\/$/);
});

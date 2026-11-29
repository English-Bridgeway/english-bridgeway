import { expect, test } from '@playwright/test';
import { open, watchErrors } from './helpers';

// Runs in the "phone" project (Pixel 7 screen, touch).
test('the menu opens on a phone and goes to another page', async ({ page }) => {
  const noErrors = watchErrors(page);
  await open(page, '/');
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('link', { name: 'Courses', exact: true }).first().click();
  await expect(page).toHaveURL(/\/courses/);
  await expect(page.locator('h1').first()).toHaveText(/Courses/);
  noErrors();
});

test('pages fit the phone screen (no sideways scrolling)', async ({ page }) => {
  for (const path of ['/', '/courses', '/grammar', '/pricing', '/register']) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `${path} is wider than the screen`).toBeLessThanOrEqual(1);
  }
});

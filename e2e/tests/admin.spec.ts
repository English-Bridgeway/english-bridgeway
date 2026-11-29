import { expect, test } from '@playwright/test';
import { open } from './helpers';

const email = process.env.E2E_ADMIN_EMAIL;
const password = process.env.E2E_ADMIN_PASSWORD;

test('the admin panel refuses a wrong password', async ({ page }) => {
  await open(page, '/admin');
  await page.getByLabel('Email').fill('intruder@example.test');
  await page.getByLabel('Password').fill('not-the-password');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('Email or password is incorrect.')).toBeVisible();
});

test.describe('signed in as the owner', () => {
  test.skip(!email || !password, 'Set E2E_ADMIN_EMAIL and E2E_ADMIN_PASSWORD');

  test('dashboard and main admin pages open', async ({ page }) => {
    await open(page, '/admin');
    await page.getByLabel('Email').fill(email!);
    await page.getByLabel('Password').fill(password!);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText(/Welcome, /)).toBeVisible();
    for (const name of ['Learners', 'Orders & payments', 'Courses', 'Site settings', 'Payment gateway']) {
      await page.getByRole('link', { name, exact: true }).click();
      await expect(page.locator('h1').first()).not.toBeEmpty();
    }
  });
});

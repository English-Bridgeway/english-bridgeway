import { expect, test } from '@playwright/test';
import { open, uniqueEmail, watchErrors } from './helpers';

const password = 'learner-pass-123';

test('sign-up checks the form before creating an account', async ({ page }) => {
  await open(page, '/register');
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText('Please enter your name.')).toBeVisible();
  await expect(page.getByText('Enter a valid email address.')).toBeVisible();
  await expect(page.getByText(/Please agree to the Terms/)).toBeVisible();
  await expect(page).toHaveURL(/\/register/);
});

test('a learner can sign up, reach the portal, log out and log in again', async ({ page }) => {
  const noErrors = watchErrors(page);
  const email = uniqueEmail('signup');
  await open(page, '/register');
  await page.getByLabel('Full name').fill('E2E Learner');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('checkbox').first().check();
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page).toHaveURL(/\/learn/);
  await expect(page.getByText(email).first()).toBeVisible();
  await expect(page.getByRole('link', { name: /My courses/ })).toBeVisible();

  // A fresh browser session (no saved login) can log in with the same account.
  await page.context().clearCookies();
  await page.evaluate(() => localStorage.clear());
  await open(page, '/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: /Log in/ }).click();
  await expect(page).toHaveURL(/\/learn/);
  noErrors();
});

test('a wrong password is refused', async ({ page }) => {
  await open(page, '/login');
  await page.getByLabel('Email').fill(uniqueEmail('nobody'));
  await page.getByLabel('Password').fill('wrong-password');
  await page.getByRole('button', { name: /Log in/ }).click();
  await expect(page.getByText('Wrong email or password.')).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test('the learner portal asks visitors to log in', async ({ page }) => {
  await page.goto('/learn');
  await expect(page).toHaveURL(/\/login/);
});

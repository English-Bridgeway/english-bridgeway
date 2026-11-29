import { expect, type Page } from '@playwright/test';

/** Closes the cookie banner (first visit) so it doesn't cover buttons. */
export async function acceptCookies(page: Page) {
  const accept = page.getByRole('button', { name: 'Accept all' });
  if (await accept.isVisible().catch(() => false)) await accept.click();
}

/** Collects JavaScript errors on the page; call the returned check at the end of a test. */
export function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  return () => expect(errors, 'JavaScript errors on the page').toEqual([]);
}

export const uniqueEmail = (tag: string) => `e2e-${tag}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@example.test`;

/**
 * Opens a page and waits until the app has taken over the server-rendered HTML, so typing
 * into a form isn't lost when React attaches to it.
 */
export async function open(page: Page, path: string) {
  const res = await page.goto(path, { waitUntil: 'networkidle' });
  await acceptCookies(page);
  return res;
}

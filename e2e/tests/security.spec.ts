import { expect, test } from '@playwright/test';

test('pages send the security headers', async ({ request }) => {
  const res = await request.get('/');
  const h = res.headers();
  expect(h['x-content-type-options']).toBe('nosniff');
  expect(h['x-frame-options']).toBe('SAMEORIGIN');
  expect(h['content-security-policy']).toContain("frame-ancestors 'self'");
  expect(h['permissions-policy']).toContain('microphone=(self)');
  expect(h['server'] ?? '').not.toMatch(/\d/);
  expect(h['x-powered-by']).toBeUndefined();
});

test('secret files are never served', async ({ request }) => {
  for (const path of ['/.env', '/.git/config', '/server/.env']) {
    expect((await request.get(path)).status(), path).not.toBe(200);
  }
});

test('the admin API needs a session', async ({ request }) => {
  expect((await request.get('/api/admin/learners')).status()).toBe(401);
  expect((await request.get('/api/admin/orders')).status()).toBe(401);
});

// API tests against a real PostgreSQL database (DATABASE_URL, default postgres://postgres:postgres@localhost:5432/english_bridgeway_test).
// Run: npm test   (CI starts a postgres service; locally any empty database works, the tests reset it)
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';

process.env.NODE_ENV = 'test';
process.env.DATABASE_URL ||= 'postgres://postgres:postgres@localhost:5432/english_bridgeway_test';
process.env.JWT_SECRET ||= 'test-secret-that-is-long-enough-0123456789';
process.env.ADMIN_EMAIL = 'owner@example.test';
process.env.ADMIN_PASSWORD = 'Owner-password-123';
delete process.env.WEB_DIST;

let server: Server;
let base = '';
let closeDb: () => Promise<void> = async () => {};

const api = (path: string, init: RequestInit & { json?: unknown; token?: string } = {}) => {
  const headers = new Headers(init.headers);
  if (init.json !== undefined) headers.set('content-type', 'application/json');
  if (init.token) headers.set('authorization', `Bearer ${init.token}`);
  return fetch(base + path, { ...init, headers, body: init.json !== undefined ? JSON.stringify(init.json) : init.body });
};

before(async () => {
  const db = await import('../src/db');
  await db.sequelize.authenticate();
  await db.sequelize.getQueryInterface().dropAllTables();
  await db.initDatabase();
  await (await import('../src/services/content')).seedContentIfEmpty();
  await (await import('../src/services/auth')).ensureFirstAdmin();
  const { createApp } = await import('../src/app');
  server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  closeDb = () => db.sequelize.close();
});

after(async () => {
  await new Promise((resolve) => server?.close(resolve));
  await closeDb();
});

describe('public API', () => {
  it('reports health', async () => {
    const res = await api('/api/health');
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
  });

  it('sends security headers and hides the framework', async () => {
    const res = await api('/api/health');
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
    assert.equal(res.headers.get('x-powered-by'), null);
  });

  it('does not allow cross-origin requests from unknown sites', async () => {
    const res = await api('/api/health', { headers: { origin: 'https://evil.example' } });
    assert.equal(res.headers.get('access-control-allow-origin'), null);
  });

  it('serves the seeded content', async () => {
    const res = await api('/api/content');
    assert.equal(res.status, 200);
    const body = (await res.json()) as Record<string, unknown>;
    assert.ok(body && typeof body === 'object');
  });

  it('answers unknown API paths with JSON 404', async () => {
    const res = await api('/api/does-not-exist');
    assert.equal(res.status, 404);
    assert.equal(((await res.json()) as { message: string }).message, 'Not found');
  });

  it('rejects malformed JSON with 400, not 500', async () => {
    const res = await api('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{bad' });
    assert.equal(res.status, 400);
  });
});

describe('learner accounts', () => {
  const email = `learner-${Date.now()}@example.test`;
  let token = '';

  it('requires a session for /api/me', async () => {
    assert.equal((await api('/api/me')).status, 401);
    assert.equal((await api('/api/me', { token: 'forged.token.value' })).status, 401);
  });

  it('validates sign-up input', async () => {
    const res = await api('/api/auth/register', { method: 'POST', json: { name: 'A', email: 'nope', password: 'x' } });
    assert.equal(res.status, 400);
  });

  it('signs up, then reads the profile with the token', async () => {
    const res = await api('/api/auth/register', { method: 'POST', json: { name: 'Test Learner', email, password: 'learner-pass-123' } });
    assert.equal(res.status, 201);
    const body = (await res.json()) as { token: string; user: Record<string, unknown> };
    assert.ok(body.token);
    assert.equal(body.user.passwordHash, undefined, 'password hash must never be sent');
    token = body.token;
    const me = await api('/api/me', { token });
    assert.equal(me.status, 200);
    assert.equal(((await me.json()) as { user: { email: string } }).user.email, email);
  });

  it('refuses a duplicate account', async () => {
    const res = await api('/api/auth/register', { method: 'POST', json: { name: 'Again', email, password: 'learner-pass-123' } });
    assert.equal(res.status, 409);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const wrong = await api('/api/auth/login', { method: 'POST', json: { email, password: 'wrong-password' } });
    const unknown = await api('/api/auth/login', { method: 'POST', json: { email: 'nobody@example.test', password: 'wrong-password' } });
    assert.equal(wrong.status, 401);
    assert.equal(unknown.status, 401);
    assert.deepEqual(await wrong.json(), await unknown.json());
  });

  it('does not let a learner token into the admin API', async () => {
    assert.equal((await api('/api/admin/me', { token })).status, 401);
  });
});

describe('admin API', () => {
  it('requires a session', async () => {
    assert.equal((await api('/api/admin/me')).status, 401);
  });

  it('signs in the first owner from ADMIN_EMAIL / ADMIN_PASSWORD', async () => {
    const res = await api('/api/admin/auth/login', {
      method: 'POST',
      json: { email: 'owner@example.test', password: 'Owner-password-123' },
    });
    assert.equal(res.status, 200);
    const { token } = (await res.json()) as { token: string };
    const me = await api('/api/admin/me', { token });
    assert.equal(me.status, 200);
  });

  it('locks out repeated wrong passwords (rate limit)', async () => {
    const tries = [];
    for (let i = 0; i < 10; i++) {
      tries.push((await api('/api/admin/auth/login', { method: 'POST', json: { email: 'brute@example.test', password: 'guess' + i } })).status);
    }
    assert.equal(tries[0], 401);
    assert.equal(tries.at(-1), 429);
  });
});

describe('payment webhook', () => {
  it('rejects an unsigned Cashfree webhook', async () => {
    const res = await api('/api/webhooks/cashfree', { method: 'POST', json: { type: 'PAYMENT_SUCCESS_WEBHOOK', data: {} } });
    assert.ok(res.status >= 400 && res.status < 500, `expected 4xx, got ${res.status}`);
  });
});

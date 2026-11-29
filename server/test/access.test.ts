import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

process.env.JWT_SECRET ||= 'test-secret-that-is-long-enough-0123456789';

describe('accessState', async () => {
  const { accessState } = await import('../src/services/access');
  const now = Date.parse('2026-11-01T00:00:00Z');
  const learner = (over: Record<string, unknown>) =>
    ({ active: true, trialEndsAt: null, accessUntil: null, accessUnlimited: false, ...over }) as never;

  it('blocked accounts have no access', () => {
    const s = accessState(learner({ active: false, accessUnlimited: true }), now);
    assert.equal(s.status, 'blocked');
    assert.equal(s.full, false);
  });

  it('unlimited access opens everything', () => {
    const s = accessState(learner({ accessUnlimited: true }), now);
    assert.equal(s.status, 'unlimited');
    assert.equal(s.full, true);
  });

  it('granted access until a future date is full access', () => {
    const s = accessState(learner({ accessUntil: new Date(now + 86400_000) }), now);
    assert.equal(s.status, 'active');
    assert.equal(s.full, true);
  });

  it('a running trial is not full access', () => {
    const s = accessState(learner({ trialEndsAt: new Date(now + 3600_000) }), now);
    assert.equal(s.status, 'trial');
    assert.equal(s.full, false);
  });

  it('access that ended is expired', () => {
    const s = accessState(learner({ accessUntil: new Date(now - 1000), trialEndsAt: new Date(now - 1000) }), now);
    assert.equal(s.status, 'expired');
    assert.equal(s.full, false);
  });
});

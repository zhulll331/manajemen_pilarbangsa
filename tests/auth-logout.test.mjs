import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getLogoutCookieNames,
  hasSupabaseAuthCookie,
  isCookieDeletion,
  isSupabaseAuthCookieName,
  normalizeSessionCookieOptions,
} from '../src/lib/auth/cookies.ts';

test('isSupabaseAuthCookieName identifies Supabase auth cookies only', () => {
  assert.equal(isSupabaseAuthCookieName('sb-abc123-auth-token'), true);
  assert.equal(isSupabaseAuthCookieName('sb-abc123-auth-token.0'), true);
  assert.equal(isSupabaseAuthCookieName('sb-abc123-auth-token-code-verifier'), true);
  assert.equal(isSupabaseAuthCookieName('pb_selected_period_id'), false);
  assert.equal(isSupabaseAuthCookieName('theme'), false);
});

test('hasSupabaseAuthCookie ignores empty and non-Supabase cookies', () => {
  assert.equal(
    hasSupabaseAuthCookie([
      { name: 'pb_selected_period_id', value: 'period-1' },
      { name: 'sb-abc-auth-token', value: '' },
    ]),
    false
  );

  assert.equal(
    hasSupabaseAuthCookie([
      { name: 'pb_selected_period_id', value: 'period-1' },
      { name: 'sb-abc-auth-token.0', value: 'base64-chunk' },
    ]),
    true
  );
});

test('isCookieDeletion detects empty values, maxAge 0, and epoch expires', () => {
  assert.equal(isCookieDeletion('', { maxAge: 3600 }), true);
  assert.equal(isCookieDeletion('token', { maxAge: 0 }), true);
  assert.equal(isCookieDeletion('token', { expires: new Date(0) }), true);
  assert.equal(isCookieDeletion('token', { maxAge: 3600 }), false);
  assert.equal(
    isCookieDeletion('token', { expires: new Date('2030-01-01T00:00:00Z') }),
    false
  );
});

test('normalizeSessionCookieOptions preserves deletion attributes and strips persistence on set', () => {
  const deleted = normalizeSessionCookieOptions('', {
    path: '/',
    sameSite: 'lax',
    maxAge: 3600,
  });
  assert.equal(deleted.path, '/');
  assert.equal(deleted.sameSite, 'lax');
  assert.equal(deleted.maxAge, 0);
  assert.equal(deleted.expires?.getTime(), 0);

  const deletedByMaxAge = normalizeSessionCookieOptions('stale', {
    path: '/',
    maxAge: 0,
  });
  assert.equal(deletedByMaxAge.maxAge, 0);
  assert.equal(deletedByMaxAge.expires?.getTime(), 0);

  const sessionSet = normalizeSessionCookieOptions('jwt-payload', {
    path: '/',
    sameSite: 'lax',
    maxAge: 34560000,
    expires: new Date('2028-01-01T00:00:00Z'),
  });
  assert.equal(sessionSet.path, '/');
  assert.equal(sessionSet.sameSite, 'lax');
  assert.equal(sessionSet.maxAge, undefined);
  assert.equal(sessionSet.expires, undefined);
});

test('getLogoutCookieNames collects deduplicated sb-* cookies and selected period cookie', () => {
  const names = getLogoutCookieNames(
    [
      { name: 'sb-proj-auth-token.0' },
      { name: 'sb-proj-auth-token.1' },
      { name: 'sb-proj-auth-token.0' },
      { name: 'sb-proj-auth-token-code-verifier' },
      { name: 'pb_selected_period_id' },
      { name: 'other_cookie' },
    ],
    'pb_selected_period_id'
  );

  assert.deepEqual(names, [
    'sb-proj-auth-token.0',
    'sb-proj-auth-token.1',
    'sb-proj-auth-token-code-verifier',
    'pb_selected_period_id',
  ]);
});

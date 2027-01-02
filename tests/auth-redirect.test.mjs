import test from 'node:test';
import assert from 'node:assert/strict';
import { safeReturnTo, resolveReturnTo, authPath } from '../src/features/auth/utils/auth-redirect.ts';

test('accepts supported internal destinations including query and hash', () => {
  for (const path of [
    '/', '/app', '/profile', '/library/', '/notifications?filter=unread#inbox', '/plans',
    '/join/ABC123', '/join/abc-123?source=email#invite', '/space/8', '/space/8/settings?section=members', '/space/8/notes', '/space/8/notes/3?source=share',
    '/admin', '/admin/user', '/admin/users', '/admin/users/42', '/admin/plan-requests?id=42', '/admin/spaces', '/admin/spaces/42',
    '/admin/documents', '/admin/documents/42?tab=details#status', '/admin/settings', '/Admin/Documents/42/',
  ]) {
    assert.equal(safeReturnTo(path), path);
  }
});

test('rejects external URLs, auth loops, unsupported routes and malformed paths', () => {
  for (const path of ['https://evil.example', '//evil.example', '/\\evil.example', '/login', '/register',
    '/forgot-password', '/reset-password', '/verify-email', '/unknown', '/space/0', '/space/8/other', '/space/8/notes/0', '/space/8/notes/4/edit',
    '/join/', '/join/%2f%2fevil', '/admin/documents/0', '/admin/spaces/-1', '/admin/users/example',
    '/admin/documents/42/other', '/space/../%2e//', '/profile\n', 'javascript:alert(1)']) {
    assert.equal(safeReturnTo(path), null, path);
  }
});

test('prefers a valid URL destination over per-tab storage and safely builds auth links', () => {
  assert.equal(resolveReturnTo('?redirect=%2Fjoin%2FABC', '/profile'), '/join/ABC');
  assert.equal(resolveReturnTo('?redirect=https%3A%2F%2Fevil.example', '/profile'), '/profile');
  assert.equal(resolveReturnTo('', '//evil.example'), null);
  assert.equal(authPath('/login', '/join/ABC', true), '/login?redirect=%2Fjoin%2FABC&expired=true');
  assert.equal(authPath('/login', '//evil.example'), '/login');
});

test('preserves the full destination when building a login link for an expired session', () => {
  const target = '/admin/documents/42?tab=details#status';
  const loginUrl = new URL(authPath('/login', target, true), 'https://mora.invalid');

  assert.equal(loginUrl.pathname, '/login');
  assert.equal(loginUrl.searchParams.get('expired'), 'true');
  assert.equal(resolveReturnTo(loginUrl.search, '/profile'), target);
});

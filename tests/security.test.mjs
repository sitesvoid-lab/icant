import test from 'node:test';
import assert from 'node:assert/strict';
import { activationMatches, hashPassword, verifyPassword, passwordIssue, parseCookies } from '../netlify/functions/lib/security.mjs';
import { normalizeState, publicState, normalizeOrderInput } from '../netlify/functions/lib/validation.mjs';
import { cloneInitialState } from '../shared/seed.mjs';

test('activation rejects codes that do not match the server-side hash', () => {
  assert.equal(activationMatches('ICANT-ERRADO'), false);
});

test('password is salted and verified', () => {
  const record = hashPassword('SenhaMuitoForte2026');
  assert.equal(verifyPassword('SenhaMuitoForte2026', record), true);
  assert.equal(verifyPassword('SenhaErrada2026', record), false);
  assert.ok(passwordIssue('fraca'));
  assert.equal(passwordIssue('SenhaMuitoForte2026'), '');
});

test('state normalization excludes unsafe fields from public state', () => {
  const state = normalizeState({ ...cloneInitialState(), secret: 'never' });
  const visible = publicState(state);
  assert.equal('coupons' in visible, false);
  assert.equal('secret' in visible, false);
  assert.ok(visible.products.length > 20);
});

test('orders require valid customer and items', () => {
  const value = normalizeOrderInput({ customer: { name: 'Brian', email: 'brian@example.com', phone: '31999999999' }, items: [{ id: 'p01', qty: 2 }] });
  assert.equal(value.items[0].qty, 2);
  assert.throws(() => normalizeOrderInput({ customer: {}, items: [] }));
  assert.equal(parseCookies('a=1; icant_session=abc').icant_session, 'abc');
});

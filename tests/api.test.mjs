import test from 'node:test';
import assert from 'node:assert/strict';
import { createHandler } from '../netlify/functions/api.mjs';
import { hashPassword } from '../netlify/functions/lib/security.mjs';
import { normalizeState } from '../netlify/functions/lib/validation.mjs';
import { cloneInitialState } from '../shared/seed.mjs';

class MemoryStore {
  constructor() { this.rows = new Map(); this.version = 0; }
  value(entry, type) {
    if (!entry) return null;
    if (type === 'arrayBuffer') return entry.data;
    if (type === 'json') return structuredClone(entry.data);
    return typeof entry.data === 'string' ? entry.data : JSON.stringify(entry.data);
  }
  async get(key, options = {}) { return this.value(this.rows.get(key), options.type); }
  async getWithMetadata(key, options = {}) {
    const entry = this.rows.get(key);
    return entry ? { data: this.value(entry, options.type), etag: entry.etag, metadata: entry.metadata || {} } : null;
  }
  write(key, data, options = {}) {
    const current = this.rows.get(key);
    if (options.onlyIfNew && current) return { modified: false };
    if (options.onlyIfMatch && current?.etag !== options.onlyIfMatch) return { modified: false };
    const etag = `"${++this.version}"`;
    this.rows.set(key, { data: structuredClone(data), etag, metadata: options.metadata || {} });
    return { modified: true, etag };
  }
  async setJSON(key, data, options) { return this.write(key, data, options); }
  async set(key, data, options) { return this.write(key, data, options); }
  async delete(key) { this.rows.delete(key); }
  async list({ prefix = '' } = {}) {
    return { blobs: [...this.rows.entries()].filter(([key]) => key.startsWith(prefix)).map(([key, value]) => ({ key, etag: value.etag })), directories: [] };
  }
}

const jsonRequest = (path, method, data, headers = {}) => new Request(`http://localhost/api${path}`, {
  method,
  headers: { Origin: 'http://localhost', 'Content-Type': 'application/json', ...headers },
  body: data === undefined ? undefined : JSON.stringify(data),
});

test('API login, admin session, order and status update work end-to-end', async () => {
  const store = new MemoryStore();
  await store.setJSON('private/admin', { name: 'Brian', email: 'admin@example.com', ...hashPassword('SenhaAdminForte2026') });
  await store.setJSON('state', normalizeState(cloneInitialState()));
  const handler = createHandler(() => store);

  const publicResponse = await handler(new Request('http://localhost/api/store'));
  const publicData = await publicResponse.json();
  assert.equal(publicResponse.status, 200);
  assert.equal(publicData.products.length, 25);
  assert.equal('coupons' in publicData, false);

  const loginResponse = await handler(jsonRequest('/login', 'POST', { email: 'admin@example.com', password: 'SenhaAdminForte2026' }));
  const login = await loginResponse.json();
  const cookie = loginResponse.headers.get('set-cookie').split(';')[0];
  assert.equal(loginResponse.status, 200);
  assert.ok(login.csrf);

  const adminResponse = await handler(new Request('http://localhost/api/admin/state', { headers: { Cookie: cookie } }));
  const admin = await adminResponse.json();
  assert.equal(admin.state.products.length, 25);
  assert.equal(admin.admin.email, 'admin@example.com');

  const orderResponse = await handler(jsonRequest('/orders', 'POST', {
    customer: { name: 'Cliente Teste', email: 'cliente@example.com', phone: '31999999999', city: 'Belo Horizonte', state: 'MG' },
    items: [{ id: 'p01', qty: 1, size: 'M', color: 'Preto' }], coupon: 'ICANT10',
  }));
  const order = await orderResponse.json();
  assert.equal(orderResponse.status, 201);
  assert.ok(order.order.id.startsWith('IC'));

  const updateResponse = await handler(jsonRequest('/admin/order', 'PUT', { id: order.order.id, status: 'pago' }, { Cookie: cookie, 'X-ICANT-CSRF': login.csrf }));
  const updated = await updateResponse.json();
  assert.equal(updated.order.status, 'pago');

  const mediaResponse = await handler(jsonRequest('/admin/media', 'POST', {
    name: 'pixel.png', type: 'image/png', data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  }, { Cookie: cookie, 'X-ICANT-CSRF': login.csrf }));
  assert.equal(mediaResponse.status, 201);
  assert.match((await mediaResponse.json()).url, /^\/api\/media\//);
});

test('setup rejects an invalid activation code without creating an admin', async () => {
  const store = new MemoryStore();
  const handler = createHandler(() => store);
  const response = await handler(jsonRequest('/setup', 'POST', { activationCode: 'INVALIDO', name: 'Admin', email: 'admin@example.com', password: 'SenhaAdminForte2026' }));
  assert.equal(response.status, 403);
  assert.equal(await store.get('private/admin', { type: 'json' }), null);
});

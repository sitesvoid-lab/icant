import { getStore } from '@netlify/blobs';
import { randomBytes, randomUUID } from 'node:crypto';
import { cloneInitialState } from '../../shared/seed.mjs';
import { activationMatches, clearSessionCookie, hashPassword, newSession, parseCookies, passwordIssue, safeEqual, sessionCookie, sha256, verifyPassword } from './lib/security.mjs';
import { normalizeOrderInput, normalizeState, ORDER_STATUSES, publicState, validEmail } from './lib/validation.mjs';

const STATE_KEY = 'state';
const ADMIN_KEY = 'private/admin';
const MAX_BODY = 5_500_000;

class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

const db = () => getStore({ name: 'icant-store-v4', consistency: 'strong' });
const secureFor = (request) => !['localhost', '127.0.0.1'].includes(new URL(request.url).hostname);
const clean = (value, max = 120) => String(value ?? '').replace(/[<>]/g, '').trim().slice(0, max);

function reply(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...headers },
  });
}

function assertOrigin(request) {
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) throw new ApiError(403, 'Origem da solicitação não autorizada.');
}

async function body(request) {
  const size = Number(request.headers.get('content-length') || 0);
  if (size > MAX_BODY) throw new ApiError(413, 'O envio ultrapassa o limite permitido.');
  try { return await request.json(); } catch { throw new ApiError(400, 'Envie dados JSON válidos.'); }
}

async function getState(store = db()) {
  const current = await store.get(STATE_KEY, { type: 'json' });
  return normalizeState(current || cloneInitialState());
}

async function persistInitialState(store) {
  return store.setJSON(STATE_KEY, normalizeState(cloneInitialState()), { onlyIfNew: true });
}

async function mutateState(store, mutate) {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    let entry = await store.getWithMetadata(STATE_KEY, { type: 'json' });
    if (!entry) { await persistInitialState(store); entry = await store.getWithMetadata(STATE_KEY, { type: 'json' }); }
    const next = normalizeState(await mutate(normalizeState(entry.data)));
    const result = await store.setJSON(STATE_KEY, next, { onlyIfMatch: entry.etag });
    if (result.modified) return next;
  }
  throw new ApiError(409, 'Os dados mudaram ao mesmo tempo. Tente novamente.');
}

function ipKey(request) {
  const ip = request.headers.get('x-nf-client-connection-ip') || request.headers.get('x-forwarded-for')?.split(',')[0] || 'unknown';
  return `private/attempts/${sha256(ip.trim())}`;
}

async function assertNotLocked(store, request) {
  const record = await store.get(ipKey(request), { type: 'json' });
  if (record?.lockedUntil > Date.now()) throw new ApiError(429, 'Muitas tentativas. Aguarde 15 minutos.');
}

async function failedLogin(store, request) {
  const key = ipKey(request);
  const current = await store.get(key, { type: 'json' }) || { count: 0 };
  const count = Number(current.count || 0) + 1;
  await store.setJSON(key, { count, lockedUntil: count >= 5 ? Date.now() + 15 * 60_000 : 0, updatedAt: Date.now() });
}

async function registerOrderAttempt(store, request) {
  const key = `private/order-rate/${ipKey(request).split('/').pop()}`;
  const current = await store.get(key, { type: 'json' });
  const active = current && current.windowStartedAt > Date.now() - 60 * 60_000;
  const count = active ? Number(current.count || 0) : 0;
  if (count >= 12) throw new ApiError(429, 'Limite de pedidos atingido. Tente novamente mais tarde.');
  await store.setJSON(key, { count: count + 1, windowStartedAt: active ? current.windowStartedAt : Date.now() });
}

async function createSession(store, request, admin) {
  const session = newSession();
  await store.setJSON(`private/sessions/${sha256(session.token)}`, {
    csrf: session.csrf, email: admin.email, name: admin.name, createdAt: Date.now(), expiresAt: Date.now() + 12 * 60 * 60_000,
  });
  return { ...session, cookie: sessionCookie(session.token, secureFor(request)) };
}

async function authorize(store, request, write = false) {
  const token = parseCookies(request.headers.get('cookie')).icant_session;
  if (!token) throw new ApiError(401, 'Faça login novamente.');
  const key = `private/sessions/${sha256(token)}`;
  const session = await store.get(key, { type: 'json' });
  if (!session || session.expiresAt < Date.now()) {
    if (session) await store.delete(key);
    throw new ApiError(401, 'Sua sessão expirou.');
  }
  if (write && !safeEqual(request.headers.get('x-icant-csrf') || '', session.csrf || '')) throw new ApiError(403, 'Validação de segurança expirada.');
  return { session, key };
}

async function allOrders(store) {
  const listed = await store.list({ prefix: 'orders/' });
  const rows = await Promise.all(listed.blobs.slice(-1000).map((item) => store.get(item.key, { type: 'json' })));
  return rows.filter(Boolean).sort((a, b) => Number(b.createdAt) - Number(a.createdAt));
}

async function handleStatus(store) {
  return reply({ configured: Boolean(await store.get(ADMIN_KEY, { type: 'json' })), version: '7.4.0', zeroEnv: true });
}

async function handleSetup(store, request) {
  assertOrigin(request);
  if (await store.get(ADMIN_KEY, { type: 'json' })) throw new ApiError(409, 'O painel já foi ativado. Entre com seu e-mail e senha.');
  const data = await body(request);
  if (!activationMatches(data.activationCode)) throw new ApiError(403, 'Código de ativação inválido.');
  const email = validEmail(data.email);
  const name = clean(data.name, 100);
  const issue = passwordIssue(data.password);
  if (!email || !name) throw new ApiError(400, 'Informe nome e e-mail válidos.');
  if (issue) throw new ApiError(400, issue);
  const admin = { name, email, ...hashPassword(data.password), createdAt: Date.now(), passwordChangedAt: Date.now() };
  const created = await store.setJSON(ADMIN_KEY, admin, { onlyIfNew: true });
  if (!created.modified) throw new ApiError(409, 'O painel já foi ativado.');
  await persistInitialState(store);
  await store.setJSON(`private/audit/${Date.now()}-${randomBytes(3).toString('hex')}`, { action: 'setup', at: Date.now() });
  const session = await createSession(store, request, admin);
  return reply({ ok: true, csrf: session.csrf, admin: { name, email } }, 201, { 'Set-Cookie': session.cookie });
}

async function handleLogin(store, request) {
  assertOrigin(request);
  await assertNotLocked(store, request);
  const data = await body(request);
  const admin = await store.get(ADMIN_KEY, { type: 'json' });
  if (!admin) throw new ApiError(409, 'Ative o painel antes de entrar.');
  const ok = validEmail(data.email) === admin.email && verifyPassword(data.password, admin);
  if (!ok) { await failedLogin(store, request); throw new ApiError(401, 'E-mail ou senha incorretos.'); }
  await store.delete(ipKey(request));
  const session = await createSession(store, request, admin);
  await store.setJSON(`private/audit/${Date.now()}-${randomBytes(3).toString('hex')}`, { action: 'login', at: Date.now() });
  return reply({ ok: true, csrf: session.csrf, admin: { name: admin.name, email: admin.email } }, 200, { 'Set-Cookie': session.cookie });
}

async function handleLogout(store, request) {
  assertOrigin(request);
  const token = parseCookies(request.headers.get('cookie')).icant_session;
  if (token) await store.delete(`private/sessions/${sha256(token)}`);
  return reply({ ok: true }, 200, { 'Set-Cookie': clearSessionCookie(secureFor(request)) });
}

async function handleAdminState(store, request) {
  const { session } = await authorize(store, request);
  return reply({ state: await getState(store), orders: await allOrders(store), admin: { name: session.name, email: session.email }, csrf: session.csrf });
}

async function saveAdminState(store, request) {
  assertOrigin(request);
  await authorize(store, request, true);
  const data = await body(request);
  const state = normalizeState(data.state);
  await store.setJSON(STATE_KEY, state);
  await store.setJSON(`private/audit/${Date.now()}-${randomBytes(3).toString('hex')}`, { action: 'state-update', at: Date.now() });
  return reply({ ok: true, state });
}

async function createOrder(store, request) {
  assertOrigin(request);
  await registerOrderAttempt(store, request);
  const input = normalizeOrderInput(await body(request));
  const state = await getState(store);
  if (!state.settings.checkoutEnabled) throw new ApiError(409, 'Pedidos temporariamente indisponíveis.');
  const grouped = new Map();
  input.items.forEach((item) => {
    const groupKey = `${item.id}|${item.size}|${item.color}`;
    grouped.set(groupKey, { ...item, qty: (grouped.get(groupKey)?.qty || 0) + item.qty });
  });
  const lines = [...grouped.values()].map((item) => {
    const product = state.products.find((p) => p.id === item.id && p.active);
    if (!product || product.stock < item.qty) throw new ApiError(409, `Estoque insuficiente para ${product?.name || 'um produto'}.`);
    return { id: product.id, name: product.name, imageUrl: product.imageUrl, price: product.price, qty: item.qty, size: item.size, color: item.color };
  });
  const subtotal = lines.reduce((sum, line) => sum + line.price * line.qty, 0);
  const coupon = state.coupons.find((c) => c.active && c.code === input.coupon && subtotal >= c.minimum && (!c.expiresAt || Date.parse(c.expiresAt) > Date.now()));
  const discount = coupon ? Math.min(subtotal, coupon.type === 'fixed' ? coupon.value : subtotal * coupon.value / 100) : 0;
  const shipping = state.settings.freeShipping && subtotal - discount >= state.settings.freeShipping ? 0 : state.settings.shipping;
  const id = `IC${Date.now().toString(36).toUpperCase()}${randomBytes(2).toString('hex').toUpperCase()}`;
  const order = { id, customer: input.customer, items: lines, coupon: coupon?.code || '', notes: input.notes, subtotal, discount, shipping, total: subtotal - discount + shipping, status: 'novo', createdAt: Date.now(), updatedAt: Date.now() };
  await store.setJSON(`orders/${id}`, order, { onlyIfNew: true });
  await mutateState(store, (current) => ({ ...current, products: current.products.map((p) => {
    const quantity = lines.filter((line) => line.id === p.id).reduce((sum, line) => sum + line.qty, 0);
    return quantity ? { ...p, stock: Math.max(0, p.stock - quantity), sold: p.sold + quantity } : p;
  }) }));
  return reply({ ok: true, order: { id, total: order.total, status: order.status } }, 201);
}

async function updateOrder(store, request) {
  assertOrigin(request);
  await authorize(store, request, true);
  const data = await body(request);
  const id = clean(data.id, 80).replace(/[^A-Z0-9]/gi, '');
  if (!id.startsWith('IC') || !ORDER_STATUSES.includes(data.status)) throw new ApiError(400, 'Pedido ou status inválido.');
  const existing = await store.get(`orders/${id}`, { type: 'json' });
  if (!existing) throw new ApiError(404, 'Pedido não encontrado.');
  const next = { ...existing, status: data.status, updatedAt: Date.now() };
  await store.setJSON(`orders/${id}`, next);
  return reply({ ok: true, order: next });
}

async function uploadMedia(store, request) {
  assertOrigin(request);
  await authorize(store, request, true);
  const data = await body(request);
  const allowed = ['image/jpeg','image/png','image/webp','image/gif','image/avif','image/svg+xml'];
  if (!allowed.includes(data.type)) throw new ApiError(400, 'Formato não permitido. Use PNG, JPG, WebP, GIF, AVIF ou SVG.');
  let bytes;
  try { bytes = Buffer.from(String(data.data || ''), 'base64'); } catch { throw new ApiError(400, 'Imagem inválida.'); }
  if (!bytes.length || bytes.length > 3 * 1024 * 1024) throw new ApiError(413, 'A imagem deve ter no máximo 3 MB.');
  const signatures = {
    'image/png': bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a',
    'image/jpeg': bytes.subarray(0, 3).toString('hex') === 'ffd8ff',
    'image/gif': ['GIF87a', 'GIF89a'].includes(bytes.subarray(0, 6).toString('ascii')),
    'image/webp': bytes.subarray(0, 4).toString('ascii') === 'RIFF' && bytes.subarray(8, 12).toString('ascii') === 'WEBP',
    'image/avif': bytes.subarray(4, 12).toString('ascii').startsWith('ftypavi'),
  };
  if (data.type !== 'image/svg+xml' && !signatures[data.type]) throw new ApiError(400, 'O conteúdo do arquivo não corresponde ao formato informado.');
  if (data.type === 'image/svg+xml') {
    const svg = bytes.toString('utf8');
    if (!/<svg[\s>]/i.test(svg) || /<script|<foreignObject|javascript:|\son\w+\s*=/i.test(svg)) throw new ApiError(400, 'O SVG contém conteúdo não seguro.');
  }
  const id = randomUUID();
  const payload = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  await store.set(`media/${id}`, payload, { metadata: { contentType: data.type, name: clean(data.name, 120) } });
  return reply({ ok: true, url: `/api/media/${id}` }, 201);
}

async function serveMedia(store, id) {
  if (!/^[a-f0-9-]{36}$/i.test(id)) throw new ApiError(404, 'Imagem não encontrada.');
  const entry = await store.getWithMetadata(`media/${id}`, { type: 'arrayBuffer' });
  if (!entry) throw new ApiError(404, 'Imagem não encontrada.');
  return new Response(entry.data, { headers: { 'Content-Type': entry.metadata?.contentType || 'application/octet-stream', 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; img-src data:" } });
}

async function changePassword(store, request) {
  assertOrigin(request);
  const auth = await authorize(store, request, true);
  const data = await body(request);
  const admin = await store.get(ADMIN_KEY, { type: 'json' });
  if (!verifyPassword(data.currentPassword, admin)) throw new ApiError(401, 'Senha atual incorreta.');
  const issue = passwordIssue(data.newPassword);
  if (issue) throw new ApiError(400, issue);
  await store.setJSON(ADMIN_KEY, { ...admin, ...hashPassword(data.newPassword), passwordChangedAt: Date.now() });
  const sessions = await store.list({ prefix: 'private/sessions/' });
  await Promise.all(sessions.blobs.filter((item) => item.key !== auth.key).map((item) => store.delete(item.key)));
  return reply({ ok: true });
}

export function createHandler(storeFactory = db) {
  return async (request) => {
    const store = storeFactory();
    const pathname = new URL(request.url).pathname;
    const route = pathname.replace(/^\/\.netlify\/functions\/api/, '').replace(/^\/api/, '') || '/';
    try {
    if (request.method === 'GET' && route === '/status') return await handleStatus(store);
    if (request.method === 'GET' && route === '/store') return reply(publicState(await getState(store)));
    if (request.method === 'GET' && route.startsWith('/media/')) return await serveMedia(store, route.split('/').pop());
    if (request.method === 'POST' && route === '/setup') return await handleSetup(store, request);
    if (request.method === 'POST' && route === '/login') return await handleLogin(store, request);
    if (request.method === 'POST' && route === '/logout') return await handleLogout(store, request);
    if (request.method === 'POST' && route === '/orders') return await createOrder(store, request);
    if (request.method === 'GET' && route === '/admin/state') return await handleAdminState(store, request);
    if (request.method === 'PUT' && route === '/admin/state') return await saveAdminState(store, request);
    if (request.method === 'PUT' && route === '/admin/order') return await updateOrder(store, request);
    if (request.method === 'POST' && route === '/admin/media') return await uploadMedia(store, request);
    if (request.method === 'PUT' && route === '/admin/password') return await changePassword(store, request);
    if (request.method === 'GET' && route === '/admin/backup') {
      const { session } = await authorize(store, request);
      return reply({ project: 'ICANT-NETLIFY-ZEROENV-BRIAN-7Q4M-2026', exportedAt: new Date().toISOString(), state: await getState(store), orders: await allOrders(store), admin: { name: session.name, email: session.email } });
    }
      throw new ApiError(404, 'Rota não encontrada.');
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 500;
      if (status === 500) console.error('ICANT API error', error?.message);
      return reply({ error: status === 500 ? 'Erro interno. Tente novamente.' : error.message }, status);
    }
  };
}

export default createHandler();

import { randomUUID } from 'node:crypto';

export const ORDER_STATUSES = ['novo', 'aguardando', 'pago', 'separando', 'enviado', 'entregue', 'cancelado'];

const text = (value, max = 160) => String(value ?? '').replace(/[<>]/g, '').trim().slice(0, max);
const number = (value, min = 0, max = 999999) => Math.min(max, Math.max(min, Number(value) || 0));
const bool = (value) => Boolean(value);
const list = (value, max = 30) => Array.isArray(value) ? value.slice(0, max) : [];
const key = (value) => text(value, 80).toLowerCase().replace(/[^a-z0-9_-]/g, '') || randomUUID();

export function validEmail(value) {
  const email = String(value || '').trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 160 ? email : '';
}

function imageUrl(value) {
  const url = String(value || '').trim().slice(0, 1200);
  if (/^\/products\/[a-z0-9._/-]+$/i.test(url) || /^\/api\/media\/[a-z0-9_-]+$/i.test(url) || /^https:\/\//i.test(url)) return url;
  return '';
}

function normalizeProduct(item = {}) {
  const name = text(item.name, 120);
  return {
    id: key(item.id), name, slug: key(item.slug || name), category: key(item.category), brand: text(item.brand || 'ICANT', 60),
    price: number(item.price, 0, 99999), oldPrice: number(item.oldPrice, 0, 99999), stock: Math.round(number(item.stock, 0, 999999)),
    imageUrl: imageUrl(item.imageUrl), images: list(item.images, 8).map(imageUrl).filter(Boolean), description: text(item.description, 2500), badge: text(item.badge, 30),
    colors: list(item.colors, 30).map((v) => text(v, 40)).filter(Boolean), sizes: list(item.sizes, 30).map((v) => text(v, 30)).filter(Boolean),
    gender: ['masculino','feminino','unissex'].includes(item.gender) ? item.gender : 'unissex', active: bool(item.active), featured: bool(item.featured),
    sold: Math.round(number(item.sold, 0, 9999999)), rating: number(item.rating, 0, 5), createdAt: number(item.createdAt, 0, Date.now() + 86400000),
  };
}

export function normalizeState(input = {}) {
  const products = list(input.products, 3000).map(normalizeProduct).filter((p) => p.name && p.category && p.imageUrl);
  const ids = new Set(products.map((p) => p.id));
  return {
    schemaVersion: 4,
    products,
    categories: list(input.categories, 80).map((c, i) => ({ id: key(c.id || c.name), name: text(c.name, 80), active: bool(c.active), order: number(c.order ?? i, 0, 999) })).filter((c) => c.name),
    banners: list(input.banners, 40).map((b) => ({ id: key(b.id), title: text(b.title, 160), subtitle: text(b.subtitle, 360), buttonText: text(b.buttonText, 40), link: text(b.link || '#catalogo', 300), imageUrl: imageUrl(b.imageUrl), active: bool(b.active) })).filter((b) => b.title),
    coupons: list(input.coupons, 300).map((c) => ({ id: key(c.id), code: text(c.code, 40).toUpperCase().replace(/[^A-Z0-9_-]/g, ''), type: c.type === 'fixed' ? 'fixed' : 'percent', value: number(c.value, 0, 99999), minimum: number(c.minimum, 0, 999999), active: bool(c.active), expiresAt: text(c.expiresAt, 40) })).filter((c) => c.code),
    drops: list(input.drops, 100).map((d) => ({ id: key(d.id), name: text(d.name, 120), date: text(d.date, 40), active: bool(d.active), productIds: list(d.productIds, 100).map(key).filter((id) => ids.has(id)) })).filter((d) => d.name),
    outfits: list(input.outfits, 100).map((o) => ({ id: key(o.id), name: text(o.name, 120), active: bool(o.active), productIds: list(o.productIds, 12).map(key).filter((id) => ids.has(id)) })).filter((o) => o.name),
    reviews: list(input.reviews, 1000).map((r) => ({ id: key(r.id), productId: key(r.productId), name: text(r.name, 80), rating: Math.round(number(r.rating, 1, 5)), text: text(r.text, 800), published: bool(r.published), createdAt: number(r.createdAt, 0, Date.now()) })).filter((r) => r.text && ids.has(r.productId)),
    notifications: list(input.notifications, 200).map((n) => ({ id: key(n.id), title: text(n.title, 120), message: text(n.message, 500), active: bool(n.active), createdAt: number(n.createdAt, 0, Date.now()) })).filter((n) => n.title),
    settings: {
      storeName: text(input.settings?.storeName || 'ICANT', 40), tagline: text(input.settings?.tagline, 100), announcement: text(input.settings?.announcement, 180),
      heroTitle: text(input.settings?.heroTitle, 160), heroText: text(input.settings?.heroText, 500), contactEmail: validEmail(input.settings?.contactEmail),
      instagram: text(input.settings?.instagram, 120), whatsapp: text(input.settings?.whatsapp, 30).replace(/[^0-9]/g, ''), shipping: number(input.settings?.shipping, 0, 9999),
      freeShipping: number(input.settings?.freeShipping, 0, 999999), supportText: text(input.settings?.supportText, 500),
      accent: /^#[0-9a-f]{6}$/i.test(input.settings?.accent) ? input.settings.accent : '#f1d7df', checkoutEnabled: bool(input.settings?.checkoutEnabled),
    },
    updatedAt: new Date().toISOString(),
  };
}

export function publicState(state) {
  return {
    products: state.products.filter((p) => p.active && p.stock > 0), categories: state.categories.filter((c) => c.active),
    banners: state.banners.filter((b) => b.active), drops: state.drops.filter((d) => d.active), outfits: state.outfits.filter((o) => o.active),
    reviews: state.reviews.filter((r) => r.published), notifications: state.notifications.filter((n) => n.active), settings: state.settings, updatedAt: state.updatedAt,
  };
}

export function normalizeOrderInput(input = {}) {
  const customer = {
    name: text(input.customer?.name, 120), email: validEmail(input.customer?.email), phone: text(input.customer?.phone, 30).replace(/[^0-9]/g, ''),
    zip: text(input.customer?.zip, 10).replace(/[^0-9]/g, ''), city: text(input.customer?.city, 100), state: text(input.customer?.state, 2).toUpperCase(),
    address: text(input.customer?.address, 220), number: text(input.customer?.number, 20), complement: text(input.customer?.complement, 100),
  };
  if (!customer.name || !customer.email || customer.phone.length < 10) throw new Error('Preencha nome, e-mail e telefone válidos.');
  const items = list(input.items, 80).map((i) => ({ id: key(i.id), qty: Math.max(1, Math.min(20, Math.round(number(i.qty, 1, 20)))), size: text(i.size, 30), color: text(i.color, 40) }));
  if (!items.length) throw new Error('O carrinho está vazio.');
  return { customer, items, coupon: text(input.coupon, 40).toUpperCase(), notes: text(input.notes, 500) };
}

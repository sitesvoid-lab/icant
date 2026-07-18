import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';

const ACTIVATION_SALT = 'ICANT-2026-ACTIVATION-V1';
const ACTIVATION_HASH = '2456dce4ef33db002f4e16310afe0a45eefd3cd6783c482fb2ff8f05c14fcf4153310c9fab5de11f0d8be2d32827f66b1db79dfc20c220b277089fb969b25f8c';

export function sha256(value) {
  return createHash('sha256').update(String(value)).digest('hex');
}

export function safeEqual(left, right) {
  const a = Buffer.from(String(left));
  const b = Buffer.from(String(right));
  return a.length === b.length && timingSafeEqual(a, b);
}

export function activationMatches(code) {
  const candidate = scryptSync(String(code || '').trim(), ACTIVATION_SALT, 64).toString('hex');
  return safeEqual(candidate, ACTIVATION_HASH);
}

export function passwordIssue(password) {
  const value = String(password || '');
  if (value.length < 12) return 'A senha precisa ter no mínimo 12 caracteres.';
  if (value.length > 128) return 'A senha ultrapassa o limite permitido.';
  if (!/[a-z]/.test(value) || !/[A-Z]/.test(value) || !/\d/.test(value)) return 'Use letra maiúscula, minúscula e número na senha.';
  return '';
}

export function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  return { salt, hash: scryptSync(String(password), salt, 64).toString('hex') };
}

export function verifyPassword(password, record) {
  if (!record?.salt || !record?.hash) return false;
  const candidate = scryptSync(String(password), record.salt, 64).toString('hex');
  return safeEqual(candidate, record.hash);
}

export function newSession() {
  return { token: randomBytes(32).toString('base64url'), csrf: randomBytes(24).toString('base64url') };
}

export function parseCookies(header = '') {
  return Object.fromEntries(String(header).split(';').map((part) => part.trim().split('=').map(decodeURIComponent)).filter((pair) => pair.length === 2));
}

export function sessionCookie(token, secure = true) {
  return `icant_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=43200${secure ? '; Secure' : ''}`;
}

export function clearSessionCookie(secure = true) {
  return `icant_session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure ? '; Secure' : ''}`;
}

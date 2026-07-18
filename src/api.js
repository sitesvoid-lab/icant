let csrf = sessionStorage.getItem('icant-csrf') || '';

async function request(path, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body && !(options.body instanceof FormData)) headers.set('Content-Type', 'application/json');
  if (csrf) headers.set('X-ICANT-CSRF', csrf);
  const response = await fetch(`/api${path}`, { ...options, headers, credentials: 'same-origin' });
  const payload = await response.json().catch(() => ({ error: 'Resposta inválida do servidor.' }));
  if (!response.ok) {
    if (response.status === 401) setCsrf('');
    throw new Error(payload.error || 'Não foi possível concluir a operação.');
  }
  if (payload.csrf) setCsrf(payload.csrf);
  return payload;
}

export function setCsrf(value) {
  csrf = value || '';
  if (csrf) sessionStorage.setItem('icant-csrf', csrf);
  else sessionStorage.removeItem('icant-csrf');
}

export const api = {
  status: () => request('/status'),
  store: () => request('/store'),
  setup: (body) => request('/setup', { method: 'POST', body: JSON.stringify(body) }),
  login: (body) => request('/login', { method: 'POST', body: JSON.stringify(body) }),
  logout: () => request('/logout', { method: 'POST', body: '{}' }).finally(() => setCsrf('')),
  adminState: () => request('/admin/state'),
  saveState: (state) => request('/admin/state', { method: 'PUT', body: JSON.stringify({ state }) }),
  updateOrder: (id, status) => request('/admin/order', { method: 'PUT', body: JSON.stringify({ id, status }) }),
  upload: (body) => request('/admin/media', { method: 'POST', body: JSON.stringify(body) }),
  password: (body) => request('/admin/password', { method: 'PUT', body: JSON.stringify(body) }),
  backup: () => request('/admin/backup'),
  order: (body) => request('/orders', { method: 'POST', body: JSON.stringify(body) }),
};

export async function fileToUpload(file) {
  const maxBytes = 3 * 1024 * 1024;
  if (!file?.type?.startsWith('image/')) throw new Error('Selecione um arquivo de imagem válido.');
  if (file.size > maxBytes) throw new Error('A imagem deve ter no máximo 3 MB.');
  const data = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
    reader.readAsDataURL(file);
  });
  return { name: file.name, type: file.type, data };
}

import { authFetch } from './fms';

async function ensureSuccess(response: Response) {
  if (response.ok) return;
  const body: { message?: string; msg?: string } = await response.json().catch(() => ({}));
  throw new Error(body.message || body.msg || `操作失败（HTTP ${response.status}）`);
}

export async function uploadLogo(file: File) {
  const form = new FormData();
  form.append('file', file);
  await ensureSuccess(await authFetch('/api/fms/branding/logo', { method: 'PUT', body: form }));
}

export async function resetLogo() {
  await ensureSuccess(await authFetch('/api/fms/branding/logo', { method: 'DELETE' }));
}

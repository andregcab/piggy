const API_BASE = import.meta.env.VITE_API_URL ?? '/api';

async function send(path: string, options: RequestInit = {}) {
  const headers = new Headers(options.headers);
  headers.set('X-Piggy-Request', '1');
  if (options.body && !(options.body instanceof FormData))
    headers.set('Content-Type', 'application/json');
  const res = await fetch(API_BASE + path, {
    ...options,
    headers,
    credentials: 'include',
    cache: 'no-store',
  });
  if (
    res.status === 401 &&
    (!path.startsWith('/auth/') ||
      path === '/auth/me' ||
      path === '/auth/sessions')
  ) {
    window.dispatchEvent(new Event('piggy:expired'));
  }
  return res;
}

export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const res = await send(path, options);
  if (!res.ok) {
    const text = await res.text();
    let message = text;
    try {
      const j = JSON.parse(text) as { message?: string; error?: string };
      message = j.message || j.error || text;
    } catch (error) {
      // ignore JSON parse errors and fall back to raw text
      void error;
    }
    throw new Error(message || `HTTP ${res.status}`);
  }
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  if (!text || text.trim() === '') return undefined as T;
  return JSON.parse(text) as T;
}

export async function apiUpload<T>(
  path: string,
  formData: FormData,
  options: RequestInit = {},
): Promise<T> {
  return api<T>(path, { ...options, method: 'POST', body: formData });
}

/** File name from a Content-Disposition header, or the fallback. */
export function filenameFromDisposition(
  header: string | null,
  fallback = 'download',
): string {
  const match = header ? /filename="?([^";]+)"?/i.exec(header) : null;
  return match?.[1] ?? fallback;
}

/** Fetch an authenticated file and hand it to the browser as a download. */
export async function apiDownload(
  path: string,
  fallbackName: string,
): Promise<void> {
  const res = await send(path);
  if (!res.ok) throw new Error(`Download failed (HTTP ${res.status})`);
  const url = URL.createObjectURL(await res.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = filenameFromDisposition(
    res.headers.get('Content-Disposition'),
    fallbackName,
  );
  link.click();
  URL.revokeObjectURL(url);
}

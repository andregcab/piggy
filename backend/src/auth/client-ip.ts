type Headers = Record<string, string | string[] | undefined>;

function first(value: string | string[] | undefined): string | undefined {
  const v = Array.isArray(value) ? value[0] : value;
  return v?.split(',')[0]?.trim() || undefined;
}

/**
 * The visitor's address for rate limiting. In production every request reaches the API through
 * cloudflared and nginx, so the socket address is the same for everyone: prefer Cloudflare's
 * CF-Connecting-IP (set by Cloudflare, not spoofable from the internet), then nginx's X-Real-IP
 * (LAN / Tailscale requests that skip Cloudflare), then the socket address.
 */
export function clientIp(req: { headers?: Headers; ip?: string }): string {
  const headers = req.headers ?? {};
  return (
    first(headers['cf-connecting-ip']) ??
    first(headers['x-real-ip']) ??
    req.ip ??
    'unknown'
  );
}

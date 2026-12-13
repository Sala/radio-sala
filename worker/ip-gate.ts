/** Comma-separated client IPs allowed to reach the Worker (see wrangler `vars.ALLOWED_IPS`). */
export function parseAllowedIps(raw: string | undefined): string[] {
  if (typeof raw !== "string" || raw.trim() === "") return [];
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

/**
 * Prefer Cloudflare's connecting IP on workers.dev / proxied hostnames.
 * Do not trust client-supplied X-Forwarded-For alone.
 */
export function clientIp(request: Request): string | null {
  const connecting = request.headers.get("CF-Connecting-IP")?.trim();
  if (connecting) return connecting;
  const trueClient = request.headers.get("True-Client-IP")?.trim();
  if (trueClient) return trueClient;
  return null;
}

export function ipAllowed(request: Request, allowedRaw: string | undefined): boolean {
  const allowed = parseAllowedIps(allowedRaw);
  if (allowed.length === 0) return false;
  const ip = clientIp(request);
  if (!ip) return false;
  return allowed.includes(ip);
}

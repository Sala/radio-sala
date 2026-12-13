async function fetchBody(
  url: string,
  accept: string,
  extraHeaders?: HeadersInit,
  timeoutMs = 8000,
): Promise<{ ok: true; text: string; host: string } | { ok: false; error: string }> {
  const host = new URL(url).host;
  try {
    const response = await fetch(url, {
      headers: {
        accept,
        "user-agent": "RadioSala/0.1 (personal radio station)",
        ...extraHeaders,
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    const text = await response.text();
    const clipped = text.replace(/key=[^&\s"]+/gi, "key=redacted").slice(0, 180);
    if (!response.ok) {
      return { ok: false, error: `${host} returned ${response.status}${clipped ? `: ${clipped}` : ""}` };
    }
    return { ok: true, text, host };
  } catch (error) {
    const message = error instanceof Error ? error.message : "request failed";
    return { ok: false, error: `${host} did not answer (${message})` };
  }
}

export async function fetchJson(
  url: string,
  extraHeaders?: HeadersInit,
  timeoutMs = 8000,
): Promise<{ ok: true; body: unknown } | { ok: false; error: string }> {
  const result = await fetchBody(url, "application/json", extraHeaders, timeoutMs);
  if (!result.ok) return result;
  try {
    return { ok: true, body: JSON.parse(result.text) as unknown };
  } catch {
    return { ok: false, error: `${result.host} did not return JSON` };
  }
}

export async function fetchText(
  url: string,
  extraHeaders?: HeadersInit,
  timeoutMs = 8000,
): Promise<{ ok: true; text: string; host: string } | { ok: false; error: string }> {
  return fetchBody(url, "application/rss+xml, application/xml, text/xml, text/plain", extraHeaders, timeoutMs);
}

export type AllowedEmail = {
  email: string;
  createdAt: string;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function parseEmailInput(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = normalizeEmail(value);
  if (email.length < 5 || email.length > 254) return null;
  if (!EMAIL_PATTERN.test(email)) return null;
  return email;
}

export async function listAllowedEmails(env: Env): Promise<AllowedEmail[]> {
  const listed = await env.DB.prepare(
    "SELECT email, created_at FROM allowed_emails ORDER BY created_at ASC, email ASC",
  ).all<{ email: string; created_at: string }>();
  return listed.results.map((row) => ({ email: row.email, createdAt: row.created_at }));
}

export async function emailIsAllowed(env: Env, email: string): Promise<boolean> {
  const row = await env.DB.prepare("SELECT email FROM allowed_emails WHERE email = ?")
    .bind(normalizeEmail(email))
    .first();
  return Boolean(row);
}

export async function addAllowedEmail(
  env: Env,
  email: string,
): Promise<{ ok: true; email: string } | { ok: false; error: string; status: 400 | 409 }> {
  const normalized = parseEmailInput(email);
  if (!normalized) {
    return { ok: false, error: "That does not look like an email address.", status: 400 };
  }
  const existing = await env.DB.prepare("SELECT email FROM allowed_emails WHERE email = ?")
    .bind(normalized)
    .first();
  if (existing) {
    return { ok: false, error: "That email is already on the allowlist.", status: 409 };
  }
  await env.DB.prepare("INSERT INTO allowed_emails (email, created_at) VALUES (?, ?)")
    .bind(normalized, new Date().toISOString())
    .run();
  return { ok: true, email: normalized };
}

export async function removeAllowedEmail(
  env: Env,
  email: string,
): Promise<{ ok: true; email: string } | { ok: false; error: string; status: 400 | 404 | 409 }> {
  const normalized = parseEmailInput(email);
  if (!normalized) {
    return { ok: false, error: "That does not look like an email address.", status: 400 };
  }
  const countRow = await env.DB.prepare("SELECT COUNT(*) AS total FROM allowed_emails")
    .first<{ total: number }>();
  const total = Number(countRow?.total ?? 0);
  if (total <= 1) {
    return {
      ok: false,
      error: "Keep at least one allowed email so someone can still sign in.",
      status: 409,
    };
  }
  const existing = await env.DB.prepare("SELECT email FROM allowed_emails WHERE email = ?")
    .bind(normalized)
    .first();
  if (!existing) {
    return { ok: false, error: "That email is not on the allowlist.", status: 404 };
  }
  await env.DB.prepare("DELETE FROM allowed_emails WHERE email = ?").bind(normalized).run();
  return { ok: true, email: normalized };
}

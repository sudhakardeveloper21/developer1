/**
 * Public Supabase settings (safe for browser and Edge middleware).
 * Server-only secrets (service role, webhooks) must never be read here.
 */
export type SupabasePublicEnv = {
  url: string;
  anonKey: string;
};

export function getSupabasePublicEnv():
  | ({ ok: true } & SupabasePublicEnv)
  | { ok: false } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !anonKey) return { ok: false };
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { ok: false };
    }
  } catch {
    return { ok: false };
  }
  return { ok: true, url, anonKey };
}

/** Add https:// when env is set to a bare hostname (common Hostinger misconfiguration). */
export function normalizeAppBaseUrl(raw: string): string | null {
  const trimmed = raw.trim().replace(/\/$/, "");
  if (!trimmed) return null;

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    if (!parsed.hostname) return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

/** Explicit public site URL (required on self-hosted / Hostinger). */
export function getConfiguredAppUrl(): string | null {
  const configured =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.APP_URL?.trim();
  if (!configured) return null;
  return normalizeAppBaseUrl(configured);
}

export function getAppUrl(): string {
  const configured = getConfiguredAppUrl();
  if (configured) return configured;
  const vercel = process.env.VERCEL_URL?.trim();
  if (vercel) return `https://${vercel}`;
  return "http://localhost:3000";
}

export function authAbsoluteUrl(appBase: string, path: string): URL {
  const normalized = normalizeAppBaseUrl(appBase) ?? normalizeAppBaseUrl(getAppUrl()) ?? "http://localhost:3000";
  return new URL(path, normalized.endsWith("/") ? normalized : `${normalized}/`);
}

/**
 * Resolve redirect base URL for auth handlers.
 * Prefer configured NEXT_PUBLIC_APP_URL; do not trust arbitrary proxy headers.
 */
export function resolveAppUrlForAuth(requestHost: string | null, requestOrigin: string | null): string {
  const configured = getConfiguredAppUrl();
  if (configured) return configured;

  const host = requestHost?.trim() ?? "";
  if (
    requestOrigin &&
    host &&
    !host.startsWith("0.0.0.0") &&
    host !== "127.0.0.1:3000" &&
    !host.startsWith("127.0.0.1:")
  ) {
    try {
      const origin = new URL(requestOrigin);
      if (origin.protocol === "https:" || origin.protocol === "http:") {
        return origin.origin;
      }
    } catch {
      // fall through
    }
  }

  return getAppUrl();
}

export function getSessionSigningSecret(): string | null {
  return (
    process.env.SESSION_SECRET?.trim() ||
    process.env.CRON_SECRET?.trim() ||
    null
  );
}

export function hasServiceRoleKey(): boolean {
  return Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
}

/** True when cookies should use Secure flag. */
export function isProductionCookieContext(): boolean {
  if (process.env.COOKIE_SECURE === "0") return false;
  if (process.env.COOKIE_SECURE === "1") return true;
  if (process.env.NODE_ENV === "production") return true;
  if (process.env.VERCEL) return true;
  const app = getConfiguredAppUrl();
  if (app?.startsWith("https://")) return true;
  return false;
}

export function isAppUrlMisconfigured(): boolean {
  const raw =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.APP_URL?.trim();
  if (!raw) return false;
  return getConfiguredAppUrl() === null;
}
const SENSITIVE_KEY =
  /token|password|secret|cookie|authorization|otp|refresh|access|service.?role|smtp/i;

function sanitize(data: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data)) {
    if (SENSITIVE_KEY.test(key)) {
      out[key] = "[redacted]";
    } else {
      out[key] = value;
    }
  }
  return out;
}

/** Enable with AUTH_DEBUG=1 (server only). Never logs secrets or cookie values. */
export function authDiag(event: string, data: Record<string, unknown> = {}): void {
  if (process.env.AUTH_DEBUG !== "1") return;
  console.info(`[auth:${event}]`, sanitize(data));
}
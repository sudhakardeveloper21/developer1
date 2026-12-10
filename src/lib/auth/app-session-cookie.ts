/** Edge-safe: cookie name + presence check only (signature verified in Node route handlers). */
export const APP_SESSION_COOKIE = "cc_session";

type CookieReader = {
  get(name: string): { value: string } | undefined;
};

export function hasAppSessionCookie(reader: CookieReader): boolean {
  const value = reader.get(APP_SESSION_COOKIE)?.value;
  return Boolean(value && value.includes("."));
}
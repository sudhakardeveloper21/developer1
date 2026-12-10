import { authAbsoluteUrl } from "@/lib/env";
import { encodeAppSession, type AppSessionPayload } from "@/lib/auth/app-session-core";
import { htmlRedirectTo } from "@/lib/auth/app-session-redirect";
import { buildLoginHandoffQuery } from "@/lib/auth/login-handoff";

const MAX_CC_QUERY_CHARS = 1800;

/** Send user to /auth/complete without Set-Cookie on the API response. */
export function redirectToAuthComplete(
  appBase: string,
  payload: AppSessionPayload,
  nextPath: string,
) {
  const finalize = authAbsoluteUrl(appBase, "/auth/complete");
  finalize.searchParams.set("next", nextPath);

  if (payload.v === 3) {
    const handoff = buildLoginHandoffQuery(payload.sid, payload.exp);
    finalize.searchParams.set("sid", handoff.sid);
    finalize.searchParams.set("exp", handoff.exp);
    finalize.searchParams.set("sig", handoff.sig);
    return htmlRedirectTo(finalize);
  }

  const cc = encodeAppSession(payload);
  if (cc.length <= MAX_CC_QUERY_CHARS) {
    finalize.searchParams.set("cc", cc);
    return htmlRedirectTo(finalize);
  }

  finalize.searchParams.set("cc", cc);
  return htmlRedirectTo(finalize);
}
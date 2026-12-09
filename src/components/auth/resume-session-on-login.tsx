"use client";

import { useEffect, useRef } from "react";

/** Recover when browser still has a Supabase session but server cookies are missing. */
export function ResumeSessionOnLogin({ nextPath }: { nextPath?: string }) {
  const attempted = useRef(false);

  useEffect(() => {
    if (attempted.current) return;
    attempted.current = true;

    void (async () => {
      const params = new URLSearchParams({ redirect: "0" });
      if (nextPath?.startsWith("/")) params.set("next", nextPath);
      const res = await fetch(`/api/auth/session-redirect?${params}`, {
        credentials: "same-origin",
      });
      if (res.ok) {
        const body = (await res.json().catch(() => null)) as { path?: string } | null;
        if (body?.path?.startsWith("/")) {
          window.location.replace(body.path);
        }
        return;
      }

    })();
  }, [nextPath]);

  return null;
}
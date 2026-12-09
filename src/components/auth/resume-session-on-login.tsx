"use client";

import { useEffect, useRef } from "react";

/** If HttpOnly auth cookies exist, finish sign-in via the server session endpoint. */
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
      if (!res.ok) return;
      const body = (await res.json().catch(() => null)) as { path?: string } | null;
      if (body?.path?.startsWith("/")) {
        window.location.replace(body.path);
      }
    })();
  }, [nextPath]);

  return null;
}
"use client";

import { useEffect, useRef } from "react";
import { createClient } from "@/lib/supabase/client";

/** If auth cookies exist while the login page loaded, finish sign-in without showing the form again. */
export function ResumeSessionOnLogin({ nextPath }: { nextPath?: string }) {
  const attempted = useRef(false);

  useEffect(() => {
    if (attempted.current) return;
    attempted.current = true;

    void (async () => {
      const supabase = createClient();
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) return;

      const params = new URLSearchParams();
      if (nextPath?.startsWith("/")) params.set("next", nextPath);
      const q = params.toString();
      window.location.replace(q ? `/api/auth/session-redirect?${q}` : "/api/auth/session-redirect");
    })();
  }, [nextPath]);

  return null;
}
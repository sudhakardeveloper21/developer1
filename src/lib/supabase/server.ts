import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import { MIDDLEWARE_USER_ID_HEADER } from "@/lib/auth/middleware-user";

type CookieToSet = { name: string; value: string; options: CookieOptions };

export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: CookieToSet[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Server Component — ignore
          }
        },
      },
    },
  );
}

/** User id validated in middleware on this request (avoids stale-cookie false logouts). */
export async function middlewareValidatedUserId(): Promise<string | null> {
  const h = await headers();
  const id = h.get(MIDDLEWARE_USER_ID_HEADER);
  if (id && /^[0-9a-f-]{36}$/i.test(id)) return id;
  return null;
}
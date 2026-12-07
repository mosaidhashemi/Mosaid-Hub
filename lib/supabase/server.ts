import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/env";

/** Supabase-Client mit der Sitzung des angemeldeten Nutzers (Server Components, Route Handler). */
export async function createClient() {
  const cookieStore = await cookies();

  return createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // In Server Components können keine Cookies gesetzt werden – das übernimmt proxy.ts.
        }
      },
    },
  });
}

/** Aktuellen Nutzer und Admin-Status ermitteln (einmal pro Anfrage). */
export const getSessionInfo = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return { supabase, userId: null, email: null, isAdmin: false };
  const { data: isAdmin } = await supabase.rpc("is_admin");
  return {
    supabase,
    userId: claims.sub as string,
    email: (claims.email as string | undefined) ?? null,
    isAdmin: Boolean(isAdmin),
  };
});

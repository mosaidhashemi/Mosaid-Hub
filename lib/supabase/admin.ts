import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_URL } from "@/lib/env";

/**
 * Client mit Secret Key (umgeht RLS). Nur für API-Schlüssel-Anfragen.
 * Gibt null zurück, wenn SUPABASE_SECRET_KEY nicht gesetzt ist.
 */
export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) return null;
  return createClient(SUPABASE_URL, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

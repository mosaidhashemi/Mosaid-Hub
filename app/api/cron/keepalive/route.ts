import { createPublicClient } from "@/lib/supabase/public";

/** Täglicher Aufruf durch Vercel Cron, damit das kostenlose Supabase-Projekt nicht pausiert. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ ok: false }, { status: 401 });
  }
  const { error } = await createPublicClient().from("profile").select("id").limit(1);
  return Response.json(
    { ok: !error, at: new Date().toISOString() },
    { status: error ? 500 : 200, headers: { "Cache-Control": "no-store" } },
  );
}

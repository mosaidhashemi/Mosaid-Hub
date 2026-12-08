import { createPublicClient } from "@/lib/supabase/public";

/** /go/<werkzeug> – zählt den Klick und leitet zum (Affiliate-)Link weiter. */
export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { data } = await createPublicClient().rpc("track_tool_click", { p_slug: slug });
  const target = typeof data === "string" && /^https?:\/\//.test(data) ? data : new URL("/stack", request.url).toString();
  return new Response(null, {
    status: 302,
    headers: { Location: target, "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" },
  });
}

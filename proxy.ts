import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { SUPABASE_PUBLISHABLE_KEY, SUPABASE_URL } from "@/lib/env";

/**
 * Ohne Anmeldung erreichbar: Startseite, Anmeldung, Rechtliches und technische Dateien.
 * Alles andere (Bibliothek, Einträge, Sammlungen, Stack, Verwaltung) nur mit E-Mail + Passwort.
 * APIs prüfen ihren Zugriff selbst (öffentliche Einträge bzw. API-Schlüssel).
 */
const PUBLIC_PATHS = ["/", "/impressum", "/datenschutz", "/ki-hinweis", "/admin/login", "/robots.txt", "/sitemap.xml"];
const PUBLIC_PREFIXES = ["/auth/", "/api/", "/musik/", "/video/", "/opengraph-image", "/apple-icon"];

function isPublic(pathname: string) {
  return PUBLIC_PATHS.includes(pathname) || PUBLIC_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        Object.entries(headers ?? {}).forEach(([key, value]) =>
          response.headers.set(key, value),
        );
      },
    },
  });

  // Sitzung auffrischen (nicht entfernen – hält den Login aktiv)
  const { data } = await supabase.auth.getClaims();
  const loggedIn = Boolean(data?.claims?.sub);
  const { pathname, search } = request.nextUrl;

  if (!loggedIn && !isPublic(pathname)) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    url.search = "";
    // Nach dem Anmelden zurück zur gewünschten Seite
    // Geteilte Inhalte (POST) nach dem Login auf der Teilen-Seite fortsetzen; 303 macht aus POST ein GET
    url.searchParams.set("weiter", pathname === "/teilen/empfang" ? "/teilen" : `${pathname}${search}`);
    return NextResponse.redirect(url, request.method === "GET" || request.method === "HEAD" ? 307 : 303);
  }

  return response;
}

export const config = {
  // Überall dort, wo die Sitzung gebraucht wird – nicht für statische Dateien, Embed und öffentliche API
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw\\.js|icons/|embed\\.js|embed|api/v1|api/mcp|api/cron|go/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};

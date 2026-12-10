/**
 * Rückfall, falls der Service Worker (noch) nicht aktiv ist: Text und Links übernehmen,
 * Dateien gehen dann leider verloren – beim zweiten Teilen ist der Service Worker aktiv.
 */
export async function POST(request: Request) {
  const params = new URLSearchParams({ ohne_dateien: "1" });
  try {
    const form = await request.formData();
    for (const key of ["title", "text", "url"]) {
      const value = form.get(key);
      if (typeof value === "string" && value.trim()) params.set(key, value.trim().slice(0, 4000));
    }
  } catch {
    // leeres Formular – einfach weiterleiten
  }
  return Response.redirect(new URL(`/teilen?${params}`, request.url), 303);
}

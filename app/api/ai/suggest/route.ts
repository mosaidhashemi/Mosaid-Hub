import { generateText, Output } from "ai";
import { z } from "zod";
import { aiAvailable, SUGGEST_MODEL } from "@/lib/ai";
import { getSessionInfo } from "@/lib/supabase/server";

export const maxDuration = 30;

const InputSchema = z.object({
  type: z.string().max(20).optional(),
  title: z.string().max(300).optional(),
  description: z.string().max(5000).optional(),
  prompt: z.string().max(20000).optional(),
  body_md: z.string().max(100000).optional(),
  model: z.string().max(100).optional(),
  url: z.string().max(500).optional(),
});

const SuggestionSchema = z.object({
  title: z.string().describe("Kurzer, prägnanter deutscher Titel, max. 60 Zeichen"),
  description: z.string().describe("1–2 Sätze auf Deutsch: Was ist das, wofür ist es gut?"),
  tags: z.array(z.string()).describe("4–8 kleingeschriebene Schlagwörter (deutsch oder gängige englische Fachbegriffe)"),
});

/** KI-Vorschlag für Titel, Beschreibung und Tags (nur Admin). */
export async function POST(request: Request) {
  const { isAdmin } = await getSessionInfo();
  if (!isAdmin) return Response.json({ error: "Nur für den Admin." }, { status: 403 });
  if (!aiAvailable()) {
    return Response.json({ error: "KI ist lokal nicht eingerichtet (AI_GATEWAY_API_KEY fehlt)." }, { status: 503 });
  }

  const parsed = InputSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "Ungültige Eingabe." }, { status: 400 });
  const input = parsed.data;
  const material = [
    input.type && `Art: ${input.type}`,
    input.model && `Modell/Werkzeug: ${input.model}`,
    input.title && `Bisheriger Titel: ${input.title}`,
    input.description && `Bisherige Beschreibung: ${input.description}`,
    input.prompt && `Prompt:\n${input.prompt.slice(0, 6000)}`,
    input.body_md && `Markdown (SKILL.md/README):\n${input.body_md.slice(0, 8000)}`,
    input.url && `Link: ${input.url}`,
  ]
    .filter(Boolean)
    .join("\n\n");
  if (!material.trim()) return Response.json({ error: "Bitte zuerst Prompt, Titel oder Text eingeben." }, { status: 400 });

  try {
    const { output } = await generateText({
      model: SUGGEST_MODEL,
      output: Output.object({ schema: SuggestionSchema }),
      system:
        "Du hilfst, eine persönliche KI-Bibliothek (Prompts, Bilder, Videos, Musik, Skills, Repos) zu verschlagworten. " +
        "Antworte auf Deutsch, sachlich, ohne Werbesprache. Erfinde keine Fakten, die nicht im Material stehen.",
      prompt: `Schlage Titel, Beschreibung und Tags für diesen Eintrag vor:\n\n${material}`,
      abortSignal: AbortSignal.timeout(25000),
    });
    return Response.json({
      title: output.title.slice(0, 120),
      description: output.description.slice(0, 600),
      tags: Array.from(new Set(output.tags.map((t) => t.toLowerCase().trim()).filter(Boolean))).slice(0, 8),
    });
  } catch (err) {
    return Response.json({ error: `KI-Dienst: ${(err as Error).message}` }, { status: 502 });
  }
}

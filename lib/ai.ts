import "server-only";
import { embed, embedMany } from "ai";
import type { Item } from "@/lib/types";

/** Über das Vercel AI Gateway (auf Vercel automatisch per OIDC angemeldet). */
export const EMBEDDING_MODEL = "openai/text-embedding-3-small";
export const SUGGEST_MODEL = "anthropic/claude-haiku-5.5";

/** KI-Funktionen verfügbar? Auf Vercel immer, lokal nur mit AI_GATEWAY_API_KEY. */
export function aiAvailable() {
  return Boolean(process.env.AI_GATEWAY_API_KEY || process.env.VERCEL);
}

/** Text, aus dem das Embedding eines Eintrags berechnet wird. */
export function embeddingText(
  item: Pick<Item, "type" | "title" | "description" | "prompt" | "model" | "tags" | "lyrics" | "body_md">,
) {
  return [
    item.title,
    item.type,
    item.description,
    item.prompt,
    item.tags.length ? `Tags: ${item.tags.join(", ")}` : null,
    item.model ? `Modell: ${item.model}` : null,
    item.lyrics?.slice(0, 1500),
    item.body_md?.slice(0, 4000),
  ]
    .filter(Boolean)
    .join("\n")
    .slice(0, 8000);
}

/** pgvector-Textformat, z. B. "[0.1,0.2,…]" */
export function toVector(values: number[]) {
  return `[${values.join(",")}]`;
}

export async function embedQuery(text: string) {
  const { embedding } = await embed({
    model: EMBEDDING_MODEL,
    value: text.slice(0, 2000),
    abortSignal: AbortSignal.timeout(15000),
  });
  return embedding;
}

export async function embedItems(texts: string[]) {
  const { embeddings } = await embedMany({
    model: EMBEDDING_MODEL,
    values: texts,
    maxParallelCalls: 2,
    abortSignal: AbortSignal.timeout(60000),
  });
  return embeddings;
}

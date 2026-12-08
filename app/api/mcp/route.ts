import type { AuthInfo } from "@modelcontextprotocol/server";
import { createMcpHandler, withMcpAuth } from "mcp-handler";
import { after } from "next/server";
import { z } from "zod";
import { aiAvailable, aiErrorMessage, embedQuery, embeddingText, toVector } from "@/lib/ai";
import { keyScope, rpc } from "@/lib/api";
import { BRAND, SITE_URL } from "@/lib/brand";
import { fillTemplate, templateVariables } from "@/lib/templates";
import { ITEM_TYPES, type Item } from "@/lib/types";
import { parseTags, slugify } from "@/lib/utils";

export const maxDuration = 60;

type Ctx = { http?: { authInfo?: AuthInfo } };

const tokenOf = (ctx: Ctx) => ctx.http?.authInfo?.token ?? "";
const canWrite = (ctx: Ctx) => Boolean(ctx.http?.authInfo?.scopes.includes("write"));

function text(value: unknown) {
  return { content: [{ type: "text" as const, text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }] };
}

function failure(message: string) {
  return { content: [{ type: "text" as const, text: message }], isError: true };
}

/** Kurzfassung eines Eintrags für Suchergebnisse. */
function summary(item: Item & { similarity?: number }) {
  return {
    slug: item.slug,
    title: item.title,
    type: item.type,
    model: item.model,
    tags: item.tags,
    public: item.is_public,
    ai_generated: item.ai_generated,
    prompt: item.prompt ? (item.prompt.length > 600 ? `${item.prompt.slice(0, 600)}…` : item.prompt) : null,
    description: item.description,
    template_variables: templateVariables(item.prompt),
    url: `${SITE_URL}/eintrag/${item.slug}`,
    ...(item.similarity !== undefined ? { similarity: Math.round(item.similarity * 1000) / 1000 } : {}),
  };
}

/** Embedding eines neuen Eintrags nach der Antwort berechnen (Suche nach Bedeutung). */
function embedLater(token: string, item: Item) {
  if (!aiAvailable()) return;
  after(async () => {
    try {
      const embedding = await embedQuery(embeddingText(item));
      await rpc("api_set_embedding", { p_key: token, p_id: item.id, p_embedding: toVector(embedding) });
    } catch {
      // lässt sich später unter Einstellungen → KI nachberechnen
    }
  });
}

const handler = createMcpHandler(
  (server) => {
    server.registerTool(
      "search_library",
      {
        title: "Bibliothek durchsuchen",
        description:
          "Durchsucht die persönliche KI-Bibliothek (Prompts, Bilder, Videos, Musik, Skills, Repos, Daten) inkl. privater Einträge. " +
          "Mit semantic=true wird nach Bedeutung statt nach Wörtern gesucht.",
        inputSchema: z.object({
          query: z.string().max(500).optional().describe("Suchbegriffe, z. B. 'cyberpunk stadt nacht'"),
          type: z.enum(ITEM_TYPES).optional().describe("Nur eine Art von Einträgen"),
          tag: z.string().max(60).optional(),
          semantic: z.boolean().optional().describe("Suche nach Bedeutung (ähnliche Inhalte, auch mit anderen Wörtern)"),
          limit: z.number().int().min(1).max(25).optional(),
        }),
      },
      async ({ query, type, tag, semantic, limit }, ctx) => {
        const token = tokenOf(ctx as Ctx);
        const count = limit ?? 10;
        try {
          if (semantic && query && aiAvailable()) {
            let embedding: number[];
            try {
              embedding = await embedQuery(query);
            } catch (error) {
              return failure(`${aiErrorMessage(error)} Tipp: ohne semantic=true suchen.`);
            }
            const matches = await rpc<(Item & { similarity: number })[]>("api_match_items", {
              p_key: token,
              p_embedding: toVector(embedding),
              p_count: count,
            });
            const filtered = (matches ?? []).filter((m) => (!type || m.type === type) && (!tag || m.tags.includes(tag.toLowerCase())));
            return text({ mode: "semantic", results: filtered.map(summary) });
          }
          const result = await rpc<{ items: Item[]; total: number } | null>("api_items", {
            p_key: token,
            p_type: type ?? null,
            p_tag: tag ?? null,
            p_q: query ?? null,
            p_limit: count,
            p_offset: 0,
          });
          return text({ mode: "text", total: result?.total ?? 0, results: (result?.items ?? []).map(summary) });
        } catch (error) {
          return failure(`Suche fehlgeschlagen: ${(error as Error).message}`);
        }
      },
    );

    server.registerTool(
      "get_item",
      {
        title: "Eintrag lesen",
        description: "Liefert einen Eintrag vollständig: Prompt, Negativ-Prompt, Modell, Parameter, SKILL.md/README, Songtext, Links.",
        inputSchema: z.object({ slug: z.string().min(1).max(120).describe("Adresse des Eintrags, z. B. 'neon-katze'") }),
      },
      async ({ slug }, ctx) => {
        try {
          const item = await rpc<Item | null>("api_item", { p_key: tokenOf(ctx as Ctx), p_slug: slug });
          if (!item) return failure(`Kein Eintrag mit dem Slug „${slug}“.`);
          return text({
            ...item,
            template_variables: templateVariables(item.prompt),
            url: `${SITE_URL}/eintrag/${item.slug}`,
          });
        } catch (error) {
          return failure((error as Error).message);
        }
      },
    );

    server.registerTool(
      "list_collections",
      {
        title: "Sammlungen auflisten",
        description: "Alle Sammlungen der Bibliothek mit Anzahl der Einträge.",
        inputSchema: z.object({}),
      },
      async (_args, ctx) => {
        try {
          return text(await rpc("api_collections", { p_key: tokenOf(ctx as Ctx) }));
        } catch (error) {
          return failure((error as Error).message);
        }
      },
    );

    server.registerTool(
      "fill_template",
      {
        title: "Prompt-Vorlage ausfüllen",
        description: "Setzt Werte in die Platzhalter {{…}} eines Prompts ein und liefert den fertigen Prompt.",
        inputSchema: z.object({
          slug: z.string().min(1).max(120),
          values: z.record(z.string(), z.string()).describe('z. B. {"produkt": "Sneaker", "stil": "Studiofoto"}'),
        }),
      },
      async ({ slug, values }, ctx) => {
        try {
          const item = await rpc<Item | null>("api_item", { p_key: tokenOf(ctx as Ctx), p_slug: slug });
          if (!item?.prompt) return failure(`„${slug}“ hat keinen Prompt.`);
          const variables = templateVariables(item.prompt);
          return text({
            prompt: fillTemplate(item.prompt, values),
            variables,
            missing: variables.filter((name) => !values[name]?.trim()),
          });
        } catch (error) {
          return failure((error as Error).message);
        }
      },
    );

    const saveSchema = z.object({
      title: z.string().min(1).max(300),
      prompt: z.string().min(1).max(20000),
      type: z.enum(ITEM_TYPES).optional().describe("Standard: prompt"),
      description: z.string().max(5000).optional(),
      negative_prompt: z.string().max(5000).optional(),
      model: z.string().max(100).optional().describe("z. B. Midjourney, Kling, Claude"),
      tags: z.array(z.string().max(60)).max(30).optional(),
      body_md: z.string().max(100000).optional().describe("SKILL.md oder README (bei Skills/Repos)"),
      external_url: z.string().url().optional(),
      ai_generated: z.boolean().optional(),
      is_public: z.boolean().optional().describe("Standard: privat"),
    });

    server.registerTool(
      "save_prompt",
      {
        title: "Prompt speichern",
        description: "Speichert einen neuen Prompt (oder Skill/Daten) in der Bibliothek. Standardmäßig privat.",
        inputSchema: saveSchema,
      },
      async (input, ctx) => {
        if (!canWrite(ctx as Ctx)) return failure("Dieser Schlüssel darf nur lesen. Lege einen Schlüssel mit Schreibrecht an.");
        const token = tokenOf(ctx as Ctx);
        try {
          const item = await rpc<Item>("api_create_item", {
            p_key: token,
            p_item: {
              ...input,
              type: input.type ?? "prompt",
              slug: slugify(input.title),
              tags: parseTags((input.tags ?? []).join(",")),
              ai_generated: input.ai_generated ?? false,
              is_public: input.is_public ?? false,
            },
          });
          embedLater(token, item);
          return text({ saved: true, slug: item.slug, public: item.is_public, url: `${SITE_URL}/eintrag/${item.slug}` });
        } catch (error) {
          return failure((error as Error).message);
        }
      },
    );

    server.registerTool(
      "save_variation",
      {
        title: "Variante speichern",
        description: "Speichert eine Variante (Remix) eines bestehenden Eintrags; sie erscheint im Versionsbaum des Originals.",
        inputSchema: z.object({
          parent_slug: z.string().min(1).max(120),
          prompt: z.string().min(1).max(20000),
          title: z.string().max(300).optional(),
          model: z.string().max(100).optional(),
          notes: z.string().max(5000).optional().describe("Was wurde geändert?"),
          tags: z.array(z.string().max(60)).max(30).optional(),
        }),
      },
      async ({ parent_slug, prompt, title, model, notes, tags }, ctx) => {
        if (!canWrite(ctx as Ctx)) return failure("Dieser Schlüssel darf nur lesen. Lege einen Schlüssel mit Schreibrecht an.");
        const token = tokenOf(ctx as Ctx);
        try {
          const parent = await rpc<Item | null>("api_item", { p_key: token, p_slug: parent_slug });
          if (!parent) return failure(`Kein Eintrag mit dem Slug „${parent_slug}“.`);
          const variantTitle = title?.trim() || `${parent.title} (Variante)`;
          const item = await rpc<Item>("api_create_item", {
            p_key: token,
            p_item: {
              type: "prompt",
              title: variantTitle,
              slug: slugify(variantTitle),
              prompt,
              description: notes ?? null,
              model: model ?? parent.model,
              tags: parseTags((tags ?? parent.tags).join(",")),
              parent_slug,
              ai_generated: false,
              is_public: false,
            },
          });
          embedLater(token, item);
          return text({ saved: true, slug: item.slug, parent: parent_slug, url: `${SITE_URL}/eintrag/${item.slug}` });
        } catch (error) {
          return failure((error as Error).message);
        }
      },
    );
  },
  { serverInfo: { name: BRAND.full, version: "1.0.0" } },
);

/** Schlüssel aus „Authorization: Bearer mh_…“ oder – für Apps ohne Header-Feld – aus ?key=mh_… */
async function verifyToken(request: Request, bearerToken?: string): Promise<AuthInfo | undefined> {
  const token = bearerToken || new URL(request.url).searchParams.get("key") || undefined;
  if (!token) return undefined;
  const scope = await keyScope(token).catch(() => null);
  if (!scope) return undefined;
  return { token, clientId: "creative-hub", scopes: scope === "write" ? ["read", "write"] : ["read"] };
}

const authHandler = withMcpAuth(handler, verifyToken, { required: true, requiredScopes: ["read"] });

export { authHandler as DELETE, authHandler as GET, authHandler as POST };

/* eslint-disable @next/next/no-img-element */
import { ExternalLink, Layers, Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { StarRating } from "@/components/StarRating";
import { getSessionInfo } from "@/lib/supabase/server";
import { groupTools, listTools } from "@/lib/tools";

export const metadata: Metadata = {
  title: "Mein KI-Stack",
  description: "Die KI-Werkzeuge, mit denen ich arbeite – mit Einsatzzweck und ehrlicher Bewertung.",
};

export default async function StackPage() {
  const { supabase, isAdmin } = await getSessionInfo();
  const tools = await listTools(supabase);
  const groups = groupTools(tools);
  const hasAffiliate = tools.some((t) => t.affiliate_url && t.is_public);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">Werkzeuge</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">Mein KI-Stack</h1>
          <p className="mt-2 max-w-2xl text-muted">
            Die KI-Werkzeuge, mit denen ich täglich arbeite – mit Einsatzzweck und ehrlicher Bewertung.
          </p>
        </div>
        {isAdmin && (
          <Link href="/admin/stack" className="btn btn-glass">
            <Pencil className="h-4 w-4" /> Stack verwalten
          </Link>
        )}
      </div>

      {hasAffiliate && (
        <p className="rounded-2xl border border-amber-400/40 bg-amber-400/10 p-4 text-sm leading-relaxed">
          <strong>Hinweis:</strong> Einige Links auf dieser Seite sind Affiliate-Links (mit „Anzeige“ gekennzeichnet).
          Kaufst du darüber ein, erhalte ich eine Provision – der Preis ändert sich für dich nicht. Meine Bewertungen
          bleiben davon unabhängig.
        </p>
      )}

      {groups.length === 0 && (
        <div className="glass flex flex-col items-center gap-3 rounded-[24px] px-6 py-16 text-center">
          <Layers className="h-8 w-8 text-accent" />
          <p className="text-lg font-semibold">Der Stack wird gerade zusammengestellt</p>
          {isAdmin && (
            <Link href="/admin/stack" className="btn btn-gradient">
              Werkzeuge hinzufügen
            </Link>
          )}
        </div>
      )}

      {groups.map(([category, list]) => (
        <section key={category} className="flex flex-col gap-4">
          <h2 className="text-xl font-semibold">{category}</h2>
          <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
            {list.map((tool) => (
              <article key={tool.id} id={tool.slug} className="glass glow-hover flex scroll-mt-24 flex-col gap-3 rounded-[22px] p-5">
                <div className="flex items-start gap-3">
                  {tool.logo_url ? (
                    <img src={tool.logo_url} alt="" className="h-11 w-11 shrink-0 rounded-xl object-cover" loading="lazy" />
                  ) : (
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-cyan-400 to-violet-500 text-lg font-bold text-white">
                      {tool.name.slice(0, 1)}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <h3 className="flex flex-wrap items-center gap-2 text-[17px] font-semibold">
                      {tool.name}
                      {!tool.is_public && <span className="chip !px-2 !py-0 text-[10px]">privat</span>}
                    </h3>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted">
                      <StarRating value={tool.rating} />
                      {tool.pricing && <span>{tool.pricing}</span>}
                    </div>
                  </div>
                </div>
                {tool.description && <p className="text-sm leading-relaxed text-muted">{tool.description}</p>}
                {tool.use_case && (
                  <p className="text-sm leading-relaxed">
                    <span className="font-semibold">Wofür ich es nutze: </span>
                    {tool.use_case}
                  </p>
                )}
                <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
                  <a
                    href={`/go/${tool.slug}`}
                    target="_blank"
                    rel={tool.affiliate_url ? "sponsored nofollow noopener" : "nofollow noopener"}
                    className="btn btn-glass btn-sm"
                  >
                    {tool.affiliate_url ? "Zum Tool · Affiliate-Link (Anzeige)" : "Zum Tool"}
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                  {isAdmin && <span className="text-xs text-muted">{tool.clicks} Klicks</span>}
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

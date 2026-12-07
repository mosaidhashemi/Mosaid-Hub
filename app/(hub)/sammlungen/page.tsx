import type { Metadata } from "next";
import { FolderOpen } from "lucide-react";
import { CollectionCard } from "@/components/hub/CollectionCard";
import { CollectionDialogButton } from "@/components/hub/CollectionDialog";
import { listCollections } from "@/lib/items";
import { getSessionInfo } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Sammlungen" };

export default async function CollectionsPage() {
  const { supabase, isAdmin } = await getSessionInfo();
  const collections = await listCollections(supabase);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">Persönliche Sammlungen</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">{isAdmin ? "Mein Workspace" : "Sammlungen"}</h1>
        </div>
        {isAdmin && <CollectionDialogButton />}
      </div>
      {collections.length > 0 ? (
        <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
          {collections.map((c) => (
            <CollectionCard key={c.id} collection={c} isAdmin={isAdmin} />
          ))}
        </div>
      ) : (
        <div className="glass flex flex-col items-center gap-3 rounded-[24px] px-6 py-16 text-center">
          <FolderOpen className="h-8 w-8 text-cyan-300" />
          <p className="text-muted">
            {isAdmin
              ? "Noch keine Sammlungen. Leg z. B. „Kampagne 2026“ oder „Social Media Assets“ an."
              : "Noch keine Sammlungen."}
          </p>
        </div>
      )}
    </div>
  );
}

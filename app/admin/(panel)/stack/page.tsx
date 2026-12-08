import Link from "next/link";
import { ToolManager } from "@/components/admin/ToolManager";
import { createClient } from "@/lib/supabase/server";
import { listTools } from "@/lib/tools";

export default async function AdminStackPage() {
  const tools = await listTools(await createClient());
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">KI-Stack verwalten</h1>
        <p className="max-w-3xl text-sm text-muted">
          Werkzeuge für die öffentliche Seite{" "}
          <Link href="/stack" className="text-accent hover:underline">
            /stack
          </Link>
          . Hast du einen Affiliate-Link, trag ihn ein: Der Knopf heißt dann automatisch „Affiliate-Link (Anzeige)“, oben
          erscheint der Pflichthinweis, und jeder Klick wird gezählt. Auch in deinen Einträgen wird das Modell dann mit dem
          Stack verlinkt.
        </p>
      </div>
      <ToolManager tools={tools} />
    </div>
  );
}

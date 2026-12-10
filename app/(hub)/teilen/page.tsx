import type { Metadata } from "next";
import { Suspense } from "react";
import { ShareReceiver } from "@/components/hub/ShareReceiver";
import { listCollectionsBasic } from "@/lib/items";
import { getSessionInfo } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Geteilt", robots: { index: false } };

/** Ziel von „Teilen → Creative Hub“ (Android) und vom Kurzbefehl/Erweiterung mit ?text=…&url=… */
export default async function SharePage() {
  const { supabase, isAdmin } = await getSessionInfo();
  const collections = isAdmin ? await listCollectionsBasic(supabase) : [];
  return (
    <Suspense>
      <ShareReceiver collections={collections} />
    </Suspense>
  );
}

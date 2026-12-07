import { ItemForm } from "@/components/admin/ItemForm";
import { listCollectionsBasic } from "@/lib/items";
import { createClient } from "@/lib/supabase/server";
import { first, type RawSearchParams } from "@/lib/search-params";
import { isItemType } from "@/lib/types";

export default async function NewItemPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const sp = await searchParams;
  const rawType = first(sp.type);
  const collections = await listCollectionsBasic(await createClient());
  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <h1 className="text-2xl font-bold">Neuer Eintrag</h1>
      <ItemForm initialType={isItemType(rawType) ? rawType : "prompt"} collections={collections} />
    </div>
  );
}

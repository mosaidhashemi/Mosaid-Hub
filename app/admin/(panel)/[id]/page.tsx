import Link from "next/link";
import { notFound } from "next/navigation";
import { ItemForm } from "@/components/admin/ItemForm";
import { getItemById } from "@/lib/items";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function EditItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const item = await getItemById(await createClient(), id);
  if (!item) notFound();

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Eintrag bearbeiten</h1>
        {item.is_public && (
          <Link href={`/eintrag/${item.slug}`} target="_blank" className="text-sm text-accent hover:underline">
            Öffentliche Seite ansehen ↗
          </Link>
        )}
      </div>
      <ItemForm key={item.updated_at} item={item} />
    </div>
  );
}

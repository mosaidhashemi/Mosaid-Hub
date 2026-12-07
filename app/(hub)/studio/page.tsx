import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PromptStudio, type StudioParent } from "@/components/hub/PromptStudio";
import { getItemById, listCollectionsBasic } from "@/lib/items";
import { isImageMime, isVideoMime, itemFileUrl, itemThumbUrl, videoThumbnail } from "@/lib/media";
import { first, type RawSearchParams } from "@/lib/search-params";
import { getSessionInfo } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Prompt-Studio", robots: { index: false } };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function StudioPage({ searchParams }: { searchParams: Promise<RawSearchParams> }) {
  const { supabase, userId, isAdmin } = await getSessionInfo();
  if (!userId) redirect("/admin/login");
  if (!isAdmin) redirect("/");

  const remixId = first((await searchParams).remix);
  const [item, collections] = await Promise.all([
    remixId && UUID.test(remixId) ? getItemById(supabase, remixId) : Promise.resolve(null),
    listCollectionsBasic(supabase),
  ]);

  let parent: StudioParent | null = null;
  if (item) {
    const file = itemFileUrl(item);
    const isVideoFile = Boolean(file && isVideoMime(item.file_mime));
    parent = {
      id: item.id,
      title: item.title,
      prompt: item.prompt,
      model: item.model,
      params: item.params ?? {},
      previewUrl:
        file && (isImageMime(item.file_mime) || isVideoFile)
          ? file
          : (itemThumbUrl(item) ?? videoThumbnail(item.external_url)),
      previewIsVideo: isVideoFile,
    };
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <p className="text-sm text-muted">{parent ? "Ergänzen / Remixen" : "Prompt-Baukasten"}</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">Prompt-Studio</h1>
      </div>
      <PromptStudio parent={parent} collections={collections} />
    </div>
  );
}

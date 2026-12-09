import { ExternalLink } from "lucide-react";
import { ReaVideoImporter } from "@/components/admin/ReaVideoImporter";

export default function ImportPage() {
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">Video-Analyse importieren (Rea Video)</h1>
        <p className="max-w-3xl text-sm text-muted">
          Rea Video zerlegt ein Video im Browser in seine Einstellungen und schreibt zu jedem Shot Prompts für KI-Video.
          Das Paket übernimmst du hier mit einem Klick: Jeder Shot wird ein Eintrag mit Standbild, Prompt und Messwerten
          (Kamera, Licht, Farben, Dauer).
        </p>
      </div>
      <ol className="glass flex flex-col gap-2 rounded-[24px] p-5 text-sm">
        <li>
          <strong>1.</strong> Auf{" "}
          <a href="https://reavideo.video/#tool" target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-accent hover:underline">
            reavideo.video <ExternalLink className="h-3 w-3" />
          </a>{" "}
          ein Video (MP4/WebM, bis 3 Min.) analysieren lassen – das Video verlässt dabei deinen Rechner nicht.
        </li>
        <li>
          <strong>2.</strong> Dort auf <em>„Download pack .zip“</em> klicken.
        </li>
        <li>
          <strong>3.</strong> Die ZIP-Datei hier ablegen, Shots auswählen, importieren.
        </li>
      </ol>
      <ReaVideoImporter />
    </div>
  );
}

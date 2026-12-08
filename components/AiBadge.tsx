import { Bot } from "lucide-react";
import Link from "next/link";

/** Kennzeichnung KI-generierter Inhalte (EU AI Act Art. 50). */
export function AiBadge({ model, overlay = false, detailed = false }: { model?: string | null; overlay?: boolean; detailed?: boolean }) {
  const label = detailed ? `KI-generiert${model ? ` mit ${model}` : ""}` : "KI";
  const className = `inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
    overlay ? "border-white/25 bg-black/35 text-white backdrop-blur-md" : "border-violet-400/40 bg-violet-500/10 text-accent-2"
  }`;
  if (!detailed) {
    return (
      <span className={className} title={`KI-generiert${model ? ` mit ${model}` : ""}`}>
        <Bot className="h-3 w-3" strokeWidth={2} />
        {label}
      </span>
    );
  }
  return (
    <Link href="/ki-hinweis" className={`${className} hover:border-violet-400/70`} title="Was bedeutet das?">
      <Bot className="h-3 w-3" strokeWidth={2} />
      {label}
    </Link>
  );
}

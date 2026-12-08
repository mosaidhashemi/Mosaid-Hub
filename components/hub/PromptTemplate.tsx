"use client";

import { Braces } from "lucide-react";
import { useState } from "react";
import { CopyButton } from "@/components/CopyButton";
import { fillTemplate, templateVariables } from "@/lib/templates";

/** Formular für Prompt-Vorlagen: Platzhalter {{…}} ausfüllen, fertigen Prompt kopieren. */
export function PromptTemplate({ prompt }: { prompt: string }) {
  const variables = templateVariables(prompt);
  const [values, setValues] = useState<Record<string, string>>({});
  if (!variables.length) return null;

  const filled = fillTemplate(prompt, values);
  const missing = variables.filter((name) => !values[name]?.trim()).length;

  return (
    <section className="glass flex flex-col gap-4 rounded-[24px] p-6">
      <div className="flex items-center gap-2">
        <Braces className="h-5 w-5 text-accent" />
        <h2 className="text-lg font-semibold">Vorlage ausfüllen</h2>
        <span className="text-sm text-muted">
          {variables.length} Platzhalter{missing ? ` · ${missing} offen` : " · fertig"}
        </span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {variables.map((name) => (
          <label key={name} className="flex flex-col gap-1 text-sm text-muted">
            {name}
            <input
              value={values[name] ?? ""}
              onChange={(e) => setValues({ ...values, [name]: e.target.value })}
              placeholder={`{{${name}}}`}
              className="input text-text"
            />
          </label>
        ))}
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-sm text-muted">Dein Prompt</span>
        <p className="whitespace-pre-wrap break-words rounded-xl border border-line bg-sunken p-4 font-mono text-[13px] leading-relaxed">
          {filled}
        </p>
        <div>
          <CopyButton text={filled} label="Fertigen Prompt kopieren" size="md" />
        </div>
      </div>
    </section>
  );
}

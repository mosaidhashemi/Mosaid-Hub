import type { Metadata } from "next";
import Link from "next/link";
import { AiBadge } from "@/components/AiBadge";
import { LegalPage, Section } from "@/components/legal/LegalPage";

export const metadata: Metadata = {
  title: "KI-Hinweis",
  description: "Wie KI-generierte Inhalte auf dieser Seite gekennzeichnet sind.",
};

export default function KiHinweisPage() {
  return (
    <LegalPage title="Hinweis zu KI-generierten Inhalten" updated="Dezember 2026">
      <Section title="Kennzeichnung">
        <p>
          Viele Bilder, Videos, Songs und Texte in dieser Bibliothek wurden ganz oder teilweise mit Künstlicher
          Intelligenz erstellt. Solche Einträge tragen das Zeichen <AiBadge /> auf der Vorschau und auf der Detailseite
          den Hinweis <AiBadge model="dem verwendeten Modell" detailed />. Dort steht, mit welchem Werkzeug der Inhalt
          entstanden ist, und meist auch der vollständige Prompt.
        </p>
      </Section>

      <Section title="Warum?">
        <p>
          Ich möchte transparent zeigen, was mit KI entstanden ist. Außerdem verlangt die EU-KI-Verordnung (AI Act,
          Art. 50) seit August 2026, dass bestimmte KI-erzeugte oder -veränderte Inhalte – etwa realistische Bilder,
          Videos oder Stimmen von Personen („Deepfakes“) – als solche erkennbar sind.
        </p>
      </Section>

      <Section title="Keine echten Personen oder Ereignisse">
        <p>
          KI-generierte Darstellungen zeigen keine echten Ereignisse. Wirken Personen, Orte oder Szenen realistisch,
          sind sie dennoch künstlich erzeugt, sofern sie gekennzeichnet sind.
        </p>
      </Section>

      <Section title="Herkunftsdaten in Dateien">
        <p>
          Viele KI-Werkzeuge schreiben Herkunftsdaten (z. B. C2PA „Content Credentials“) oder unsichtbare Wasserzeichen
          in ihre Dateien. Beim Download erhältst du die Originaldatei; diese Daten werden von mir nicht entfernt.
        </p>
      </Section>

      <Section title="Prompts und Rechte">
        <p>
          Die gezeigten Prompts darfst du für eigene Experimente nutzen. Die fertigen Bilder, Videos und Songs bleiben,
          soweit rechtlich möglich, meine Werke. Bitte frag mich, bevor du sie veröffentlichst oder kommerziell nutzt.
          Fragen und Hinweise gern über die Angaben im{" "}
          <Link href="/impressum" className="text-accent hover:underline">
            Impressum
          </Link>
          .
        </p>
      </Section>
    </LegalPage>
  );
}

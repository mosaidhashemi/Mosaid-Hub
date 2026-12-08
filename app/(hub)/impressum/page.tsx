import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Section } from "@/components/legal/LegalPage";
import { getProfile } from "@/lib/items";
import { addressLines, hasRequiredLegal } from "@/lib/legal";
import { getSessionInfo } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Impressum" };

export default async function ImpressumPage() {
  const { supabase, isAdmin } = await getSessionInfo();
  const profile = await getProfile(supabase);
  const legal = profile?.legal ?? {};
  const complete = hasRequiredLegal(legal);

  return (
    <LegalPage title="Impressum">
      {!complete && (
        <p className="rounded-xl border border-amber-400/40 bg-amber-400/10 p-4 text-sm">
          Die Angaben werden gerade ergänzt.
          {isAdmin && (
            <>
              {" "}
              Bitte trage sie unter{" "}
              <Link href="/admin/einstellungen" className="text-accent underline">
                Einstellungen → Rechtliches
              </Link>{" "}
              ein.
            </>
          )}
        </p>
      )}

      <Section title="Angaben gemäß § 5 DDG">
        <address className="not-italic">
          {addressLines(legal).map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </address>
      </Section>

      {(legal.email || legal.phone) && (
        <Section title="Kontakt">
          <p>
            {legal.email && (
              <span className="block">
                E-Mail:{" "}
                <a href={`mailto:${legal.email}`} className="text-accent hover:underline">
                  {legal.email}
                </a>
              </span>
            )}
            {legal.phone && <span className="block">Telefon: {legal.phone}</span>}
          </p>
        </Section>
      )}

      {(legal.vat_id || legal.w_idnr) && (
        <Section title="Steuerliche Angaben">
          <p>
            {legal.vat_id && <span className="block">Umsatzsteuer-Identifikationsnummer gemäß § 27a UStG: {legal.vat_id}</span>}
            {legal.w_idnr && <span className="block">Wirtschafts-Identifikationsnummer gemäß § 139c AO: {legal.w_idnr}</span>}
          </p>
        </Section>
      )}

      <Section title="Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV">
        <p className="whitespace-pre-line">{legal.responsible || addressLines(legal).join("\n")}</p>
      </Section>

      <Section title="KI-generierte Inhalte">
        <p>
          Viele Bilder, Videos, Texte und Songs auf dieser Seite wurden ganz oder teilweise mit KI erstellt. Sie sind mit
          „KI“ gekennzeichnet. Mehr dazu im{" "}
          <Link href="/ki-hinweis" className="text-accent hover:underline">
            KI-Hinweis
          </Link>
          .
        </p>
      </Section>

      <Section title="Verbraucherstreitbeilegung">
        <p>
          Ich bin nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer
          Verbraucherschlichtungsstelle teilzunehmen.
        </p>
      </Section>

      <Section title="Haftung für Links">
        <p>
          Diese Seite enthält Links zu externen Websites, auf deren Inhalte ich keinen Einfluss habe. Für diese Inhalte
          ist der jeweilige Anbieter verantwortlich. Werden mir Rechtsverletzungen bekannt, entferne ich solche Links
          umgehend.
        </p>
      </Section>
    </LegalPage>
  );
}

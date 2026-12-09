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
  const isPrivate = Boolean(legal.private);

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

      {isPrivate && (
        <p className="rounded-xl border border-line bg-sunken p-4 text-sm leading-relaxed">
          Dies ist eine <strong>private, nicht-kommerzielle Website</strong>. Öffentlich ist nur die Startseite; alle
          weiteren Inhalte sind ausschließlich nach Anmeldung für mich persönlich zugänglich. Es werden keine Waren oder
          Dienstleistungen angeboten und keine Werbung geschaltet.
        </p>
      )}

      <Section title={isPrivate ? "Betreiber und verantwortlich für den Inhalt" : "Angaben gemäß § 5 DDG"}>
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

      {!isPrivate && (legal.vat_id || legal.w_idnr) && (
        <Section title="Steuerliche Angaben">
          <p>
            {legal.vat_id && <span className="block">Umsatzsteuer-Identifikationsnummer gemäß § 27a UStG: {legal.vat_id}</span>}
            {legal.w_idnr && <span className="block">Wirtschafts-Identifikationsnummer gemäß § 139c AO: {legal.w_idnr}</span>}
          </p>
        </Section>
      )}

      {!isPrivate && (
        <Section title="Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV">
          <p className="whitespace-pre-line">{legal.responsible || addressLines(legal).join("\n")}</p>
        </Section>
      )}

      <Section title="KI-generierte Inhalte">
        <p>
          Bilder, Videos, Texte und Songs auf dieser Seite können ganz oder teilweise mit KI erstellt sein. Sie sind dann
          mit „KI-generiert“ gekennzeichnet. Mehr dazu im{" "}
          <Link href="/ki-hinweis" className="text-accent hover:underline">
            KI-Hinweis
          </Link>
          .
        </p>
      </Section>

      {!isPrivate && (
        <Section title="Verbraucherstreitbeilegung">
          <p>
            Ich bin nicht bereit und nicht verpflichtet, an Streitbeilegungsverfahren vor einer
            Verbraucherschlichtungsstelle teilzunehmen.
          </p>
        </Section>
      )}

      <Section title="Haftung für Links">
        <p>
          Diese Seite kann Links zu externen Websites enthalten, auf deren Inhalte ich keinen Einfluss habe. Für diese
          Inhalte ist der jeweilige Anbieter verantwortlich. Werden mir Rechtsverletzungen bekannt, entferne ich solche
          Links umgehend.
        </p>
      </Section>
    </LegalPage>
  );
}

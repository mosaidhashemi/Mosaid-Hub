import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Section } from "@/components/legal/LegalPage";
import { getProfile } from "@/lib/items";
import { addressLines } from "@/lib/legal";
import { getSessionInfo } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Datenschutzerklärung" };

const UPDATED = "Dezember 2026";

export default async function DatenschutzPage() {
  const { supabase } = await getSessionInfo();
  const profile = await getProfile(supabase);
  const legal = profile?.legal ?? {};
  const address = addressLines(legal);

  return (
    <LegalPage title="Datenschutzerklärung" updated={UPDATED}>
      <Section title="1. Verantwortlicher">
        <address className="not-italic">
          {address.length > 0 ? (
            address.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))
          ) : (
            <span>
              Siehe{" "}
              <Link href="/impressum" className="text-accent hover:underline">
                Impressum
              </Link>
            </span>
          )}
          {legal.email && <span className="block">E-Mail: {legal.email}</span>}
        </address>
      </Section>

      <Section title="2. Überblick">
        <p>
          Diese Website zeigt meine Bibliothek aus Prompts, Bildern, Videos, Musik, Skills und Repos. Du kannst sie
          ohne Konto, ohne Cookie-Banner und ohne Tracking-Cookies nutzen. Ich verarbeite nur die Daten, die für den
          Betrieb nötig sind. Inhalte von Drittanbietern (z. B. YouTube) werden erst geladen, wenn du sie anklickst.
        </p>
      </Section>

      <Section title="3. Hosting und Server-Protokolle (Vercel)">
        <p>
          Die Website wird bei Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, USA gehostet. Die Server-Funktionen
          laufen in Frankfurt am Main. Beim Aufruf verarbeitet Vercel technisch notwendige Daten, z. B. IP-Adresse,
          Datum und Uhrzeit, aufgerufene Seite, Browser und Betriebssystem. Das dient der sicheren und stabilen
          Auslieferung (Art. 6 Abs. 1 lit. f DSGVO). Vercel ist nach dem EU-US Data Privacy Framework zertifiziert;
          zusätzlich gelten Standardvertragsklauseln. Mit Vercel besteht ein Vertrag zur Auftragsverarbeitung.
        </p>
      </Section>

      <Section title="4. Datenbank, Dateien und Anmeldung (Supabase)">
        <p>
          Inhalte, Dateien und Konten speichert Supabase Inc. (970 Toa Payoh North #07-04, Singapur) auf Servern in
          Frankfurt am Main (Region eu-central-1). Als Besucher legst du dort keine Daten an. Nur wer sich anmeldet (der
          Betreiber und – sobald der Shop startet – Käufer), wird mit E-Mail-Adresse und verschlüsseltem Passwort bzw.
          Anmelde-Code gespeichert. Für die Anmeldung setzt die Website technisch notwendige Cookies (Sitzung). Rechtsgrundlage
          ist Art. 6 Abs. 1 lit. b und f DSGVO. Mit Supabase besteht ein Vertrag zur Auftragsverarbeitung mit
          Standardvertragsklauseln.
        </p>
      </Section>

      <Section title="5. Statistik ohne Cookies (Vercel Web Analytics)">
        <p>
          Um zu sehen, welche Seiten gelesen werden, nutze ich Vercel Web Analytics. Es setzt keine Cookies und speichert
          keine IP-Adressen. Besuche werden über einen Hash gezählt, der täglich neu berechnet wird, sodass du nicht
          wiedererkannt wirst. Erfasst werden u. a. aufgerufene Seite, Herkunftsseite, Land, Browser und Gerätetyp.
          Rechtsgrundlage ist mein berechtigtes Interesse an einer verbesserten Website (Art. 6 Abs. 1 lit. f DSGVO).
        </p>
      </Section>

      <Section title="6. Speicher im Browser (localStorage)">
        <p>
          Der gewählte Hell-/Dunkel-Modus, die Lautstärke und der zuletzt gespielte Song werden nur in deinem Browser
          gespeichert (localStorage) und nicht an mich übertragen. Du kannst sie jederzeit über die Browser-Einstellungen
          löschen. Dies ist für die von dir gewünschte Funktion unbedingt erforderlich (§ 25 Abs. 2 Nr. 2 TDDDG).
        </p>
      </Section>

      <Section title="7. Eingebettete Videos und Musik (nach Klick)">
        <p>
          Videos von YouTube (Google Ireland Limited, Gordon House, Barrow Street, Dublin 4, Irland) und Vimeo (Vimeo.com,
          Inc., New York, USA) sowie Musik von Spotify (Spotify AB, Stockholm, Schweden) und SoundCloud (SoundCloud Global
          Limited & Co. KG, Berlin) werden erst geladen, wenn du auf „Abspielen“ klickst. Erst dann werden Daten wie
          deine IP-Adresse an den jeweiligen Anbieter übertragen; der Anbieter kann Cookies setzen und dein Verhalten
          auswerten. YouTube wird im erweiterten Datenschutzmodus (youtube-nocookie.com) eingebunden. Rechtsgrundlage ist
          deine Einwilligung durch den Klick (Art. 6 Abs. 1 lit. a DSGVO, § 25 Abs. 1 TDDDG). Für Übermittlungen in die
          USA gilt das EU-US Data Privacy Framework.
        </p>
        <p>
          Vorschaubilder von YouTube-Videos sowie Cover von Spotify und SoundCloud werden direkt von den Servern der
          Anbieter geladen (z. B. i.ytimg.com). Dabei wird deine IP-Adresse an den Anbieter übermittelt, aber es werden
          keine Cookies gesetzt und kein Player geladen (Art. 6 Abs. 1 lit. f DSGVO).
        </p>
      </Section>

      <Section title="8. Inhalte von GitHub">
        <p>
          Auf Seiten von Repos und Skills können Bilder aus den dort angezeigten README- und SKILL.md-Dateien direkt von
          GitHub (GitHub Inc., San Francisco, USA) geladen werden. Dabei wird deine IP-Adresse an GitHub übermittelt
          (Art. 6 Abs. 1 lit. f DSGVO). GitHub ist nach dem EU-US Data Privacy Framework zertifiziert.
        </p>
      </Section>

      <Section title="9. Suche nach Bedeutung (KI)">
        <p>
          Wählst du bei einer Suche „Nach Bedeutung“, wird dein Suchbegriff – ohne IP-Adresse oder andere Angaben zu dir –
          über das Vercel AI Gateway an OpenAI (OpenAI, L.L.C., San Francisco, USA) übermittelt und in eine Zahlenfolge
          umgerechnet, mit der ähnliche Einträge gefunden werden. Der Suchbegriff wird von mir nicht gespeichert. Nach
          Angaben der Anbieter werden über die API übermittelte Daten nicht zum Training verwendet. Rechtsgrundlage ist dein
          Wunsch nach dieser Suche (Art. 6 Abs. 1 lit. b DSGVO) bzw. mein berechtigtes Interesse an einer guten Suche
          (lit. f). Für Übermittlungen in die USA gilt das EU-US Data Privacy Framework.
        </p>
      </Section>

      <Section title="10. Empfehlungen und Affiliate-Links (KI-Stack)">
        <p>
          Links auf der Seite „Mein KI-Stack“ führen über eine Weiterleitung dieser Website (/go/…). Dabei zähle ich nur,
          wie oft ein Werkzeug angeklickt wurde – ohne IP-Adresse, Cookie oder sonstige Angaben zu dir. Als „Anzeige“
          gekennzeichnete Links sind Affiliate-Links: Der jeweilige Anbieter kann nach dem Klick auf seiner eigenen Seite
          Cookies setzen, um einen Kauf mir zuzuordnen. Dafür gilt die Datenschutzerklärung des Anbieters.
        </p>
      </Section>

      <Section title="11. Kontakt per E-Mail">
        <p>
          Wenn du mir schreibst, verarbeite ich deine Angaben, um deine Anfrage zu beantworten (Art. 6 Abs. 1 lit. b
          bzw. f DSGVO), und lösche sie, wenn sie nicht mehr benötigt werden und keine Aufbewahrungspflichten bestehen.
        </p>
      </Section>

      <Section title="12. Deine Rechte">
        <p>
          Du hast das Recht auf Auskunft (Art. 15 DSGVO), Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung der
          Verarbeitung (Art. 18), Datenübertragbarkeit (Art. 20) und Widerspruch gegen Verarbeitungen auf Grundlage
          berechtigter Interessen (Art. 21). Eine Einwilligung kannst du jederzeit mit Wirkung für die Zukunft
          widerrufen. Außerdem kannst du dich bei einer Datenschutz-Aufsichtsbehörde beschweren, z. B. bei der Behörde
          deines Wohnorts.
        </p>
      </Section>

      <Section title="13. Änderungen">
        <p>
          Ich passe diese Erklärung an, wenn sich die Website ändert (z. B. wenn ein Shop oder Newsletter hinzukommt).
          Es gilt die jeweils hier veröffentlichte Fassung.
        </p>
      </Section>
    </LegalPage>
  );
}

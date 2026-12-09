import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, Section } from "@/components/legal/LegalPage";
import { getProfile } from "@/lib/items";
import { addressLines } from "@/lib/legal";
import { videoEmbedUrl } from "@/lib/media";
import { getSessionInfo } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Datenschutzerklärung" };

const UPDATED = "Dezember 2026";

type Part = { title: string; body: React.ReactNode; show?: boolean };

export default async function DatenschutzPage() {
  const { supabase } = await getSessionInfo();
  const profile = await getProfile(supabase);
  const legal = profile?.legal ?? {};
  const address = addressLines(legal);
  const isPrivate = Boolean(legal.private);
  const youtubeIntro = Boolean(videoEmbedUrl(profile?.intro_video_url)) && !profile?.intro_video_path;

  const parts: Part[] = [
    {
      title: "Verantwortlicher",
      body: (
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
      ),
    },
    {
      title: "Überblick",
      body: isPrivate ? (
        <p>
          Dies ist eine private, nicht-kommerzielle Website. Öffentlich erreichbar sind nur die Startseite und diese
          Rechtstexte. Alle weiteren Inhalte (meine Bibliothek) sind ausschließlich nach Anmeldung für mich persönlich
          zugänglich; es gibt keine Registrierung für Besucher. Es gibt kein Kontaktformular, keinen Newsletter, keine
          Werbung und keine Tracking-Cookies. Ich verarbeite nur die Daten, die für den technischen Betrieb nötig sind.
        </p>
      ) : (
        <p>
          Diese Website zeigt meine Bibliothek aus Prompts, Bildern, Videos, Musik, Skills und Repos. Du kannst sie ohne
          Tracking-Cookies nutzen. Ich verarbeite nur die Daten, die für den Betrieb nötig sind. Inhalte von
          Drittanbietern (z. B. YouTube) werden erst geladen, wenn du sie anklickst.
        </p>
      ),
    },
    {
      title: "Hosting und Server-Protokolle (Vercel)",
      body: (
        <p>
          Die Website wird bei Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, USA gehostet. Die Server-Funktionen
          laufen in Frankfurt am Main; Seitenaufrufe werden über das Netzwerk von Vercel an einem Standort möglichst nah am
          Besucher ausgeliefert. Beim Aufruf verarbeitet Vercel technisch notwendige Daten, z. B. IP-Adresse, Datum und
          Uhrzeit, aufgerufene Seite, Browser und Betriebssystem. Das dient der sicheren und stabilen Auslieferung
          (Art. 6 Abs. 1 lit. f DSGVO). Weil Vercel ein US-Unternehmen ist, kann ein Zugriff aus den USA nicht
          ausgeschlossen werden. Vercel ist nach dem EU-US Data Privacy Framework zertifiziert (Angemessenheitsbeschluss
          der EU-Kommission, Art. 45 DSGVO); zusätzlich sieht Vercels Auftragsverarbeitungsvertrag
          Standardvertragsklauseln vor (Art. 46 Abs. 2 lit. c DSGVO).
        </p>
      ),
    },
    {
      title: "Datenbank, Dateien und Anmeldung (Supabase)",
      body: (
        <p>
          Inhalte und Dateien liegen bei Supabase Inc. (970 Toa Payoh North #07-04, Singapur) auf Servern in Frankfurt am
          Main. Als Besucher legst du dort keine Daten an. {isPrivate ? "Anmelden kann sich nur der Betreiber;" : "Nur wer sich anmeldet, wird mit E-Mail-Adresse und verschlüsseltem Passwort gespeichert;"} für
          die Anmeldung werden technisch notwendige Cookies gesetzt (§ 25 Abs. 2 Nr. 2 TDDDG). Rechtsgrundlage ist Art. 6
          Abs. 1 lit. f DSGVO. Die Daten liegen in der EU (Frankfurt); soweit Supabase im Einzelfall Daten außerhalb der
          EU verarbeitet (z. B. Support aus Singapur oder den USA), geschieht das auf Grundlage von
          Standardvertragsklauseln (Art. 46 Abs. 2 lit. c DSGVO).
        </p>
      ),
    },
    {
      title: "Statistik ohne Cookies (Vercel Web Analytics)",
      body: (
        <p>
          Um zu sehen, wie oft die Seite aufgerufen wird, nutze ich Vercel Web Analytics. Es setzt keine Cookies und
          speichert keine IP-Adressen; Besuche werden über einen täglich neu berechneten Hash gezählt, sodass du nicht
          wiedererkannt wirst. Erfasst werden u. a. aufgerufene Seite, Herkunftsseite, Land, Browser und Gerätetyp
          (Art. 6 Abs. 1 lit. f DSGVO).
        </p>
      ),
    },
    {
      title: "Speicher im Browser (localStorage)",
      body: (
        <p>
          Der gewählte Hell-/Dunkel-Modus und Einstellungen des Musik-Players werden nur in deinem Browser gespeichert und
          nicht an mich übertragen. Du kannst sie jederzeit über die Browser-Einstellungen löschen (§ 25 Abs. 2 Nr. 2
          TDDDG).
        </p>
      ),
    },
    {
      title: "Video auf der Startseite",
      show: youtubeIntro,
      body: (
        <p>
          Das Video auf der Startseite wird von YouTube (Google Ireland Limited, Gordon House, Barrow Street, Dublin 4,
          Irland) bzw. Vimeo erst geladen, wenn du auf „Abspielen“ klickst. Erst dann werden Daten wie deine IP-Adresse an
          den Anbieter übertragen; YouTube wird im erweiterten Datenschutzmodus eingebunden. Rechtsgrundlage ist deine
          Einwilligung durch den Klick (Art. 6 Abs. 1 lit. a DSGVO, § 25 Abs. 1 TDDDG).
        </p>
      ),
    },
    {
      title: "Eingebettete Videos und Musik (nach Klick)",
      show: !isPrivate,
      body: (
        <p>
          Videos von YouTube und Vimeo sowie Musik von Spotify und SoundCloud werden erst geladen, wenn du auf „Abspielen“
          klickst. Erst dann werden Daten wie deine IP-Adresse an den jeweiligen Anbieter übertragen; der Anbieter kann
          Cookies setzen. Vorschaubilder von YouTube und Covers von Spotify/SoundCloud werden direkt von deren Servern
          geladen. Rechtsgrundlage: Art. 6 Abs. 1 lit. a bzw. f DSGVO.
        </p>
      ),
    },
    {
      title: "Einbindung in andere Websites",
      body: (
        <p>
          Ausgewählte Bilder können in andere Websites des Betreibers eingebunden sein. Sie werden dann von diesem Server
          geladen; dabei gelten die Angaben zum Hosting oben.
        </p>
      ),
    },
    {
      title: "Deine Rechte",
      body: (
        <p>
          Du hast das Recht auf Auskunft (Art. 15 DSGVO), Berichtigung (Art. 16), Löschung (Art. 17), Einschränkung der
          Verarbeitung (Art. 18), Datenübertragbarkeit (Art. 20) und Widerspruch gegen Verarbeitungen auf Grundlage
          berechtigter Interessen (Art. 21). Eine Einwilligung kannst du jederzeit mit Wirkung für die Zukunft
          widerrufen. Außerdem kannst du dich bei einer Datenschutz-Aufsichtsbehörde beschweren, z. B. beim Hessischen
          Beauftragten für Datenschutz und Informationsfreiheit oder der Behörde deines Wohnorts.
        </p>
      ),
    },
    {
      title: "Änderungen",
      body: <p>Ich passe diese Erklärung an, wenn sich die Website ändert. Es gilt die jeweils hier veröffentlichte Fassung.</p>,
    },
  ];

  return (
    <LegalPage title="Datenschutzerklärung" updated={UPDATED}>
      {parts
        .filter((part) => part.show !== false)
        .map((part, index) => (
          <Section key={part.title} title={`${index + 1}. ${part.title}`}>
            {part.body}
          </Section>
        ))}
    </LegalPage>
  );
}

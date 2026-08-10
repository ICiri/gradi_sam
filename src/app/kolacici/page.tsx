import type { Metadata } from "next";
import Link from "next/link";

import CookiePreferences from "@/components/consent/cookie-preferences";
import {
  LegalList,
  LegalPage,
  LegalSection,
  LegalTable,
} from "@/components/consent/legal-layout";
import { COOKIE_CONSENT_NAME, COOKIE_CONSENT_VERSION } from "@/lib/cookie-consent";

export const metadata: Metadata = {
  title: "Politika kolačića - RentBuild",
  description:
    "Koje kolačiće RentBuild koristi, čemu služe i kako promijeniti svoj odabir.",
};

export default function KolaciciPage() {
  return (
    <LegalPage
      title="Politika kolačića"
      updated={COOKIE_CONSENT_VERSION}
      intro="RentBuild trenutno postavlja samo nužne kolačiće. Nema Google Analyticsa, nema piksela društvenih mreža i nema oglasnih skripti. Analitičke i marketinške kategorije postoje kako bismo vaš odabir zabilježili prije nego ih uopće uvedemo."
    >
      <LegalSection number={1} title="Voditelj obrade">
        <p>
          Kolačiće postavlja RentBuild kao voditelj obrade. Kontakt za pitanja o podacima:
          privatnost@rentbuild.local. Puni podaci pravnog subjekta unose se prije produkcije.
        </p>
      </LegalSection>

      <LegalSection number={2} title="Koje podatke prikupljamo kolačićima">
        <LegalTable
          head={["Kolačić", "Kategorija", "Čemu služi", "Trajanje"]}
          rows={[
            [
              "rentbuild.session_token, preko https __Secure-rentbuild.session_token",
              "nužni",
              "Drži vas prijavljenima. httpOnly, sameSite lax, nedostupan JavaScriptu, a preko https i s oznakom Secure.",
              "do 7 dana",
            ],
            [
              COOKIE_CONSENT_NAME,
              "nužni",
              "Pamti vaš odabir kolačića i verziju teksta na koji se odnosi.",
              "1 godina",
            ],
            [
              "rentbuild-flash",
              "nužni",
              "Jednokratna obavijest nakon radnje, na primjer nakon zahtjeva za brisanje računa.",
              "60 sekundi",
            ],
            [
              "analitički",
              "opcionalni",
              "Ne postavljamo nijedan analitički kolačić. Ako ga uvedemo, tražit ćemo privolu.",
              "nije primjenjivo",
            ],
            [
              "marketinški",
              "opcionalni",
              "Ne postavljamo nijedan marketinški kolačić. Bez privole ga ni nećemo.",
              "nije primjenjivo",
            ],
          ]}
        />
      </LegalSection>

      <LegalSection number={3} title="Svrhe i pravne osnove">
        <LegalList
          items={[
            "Nužni kolačići: naš legitimni interes za rad i sigurnost platforme, uz obvezu iz Zakona o elektroničkim komunikacijama koja za nužne kolačiće ne traži privolu.",
            "Analitički i marketinški kolačići: isključivo privola, članak 6. stavak 1. točka a Opće uredbe. Bez privole ih ne postavljamo.",
          ]}
        />
      </LegalSection>

      <LegalSection number={4} title="Razdoblje čuvanja">
        <LegalList
          items={[
            "Kolačić prijave traje do 7 dana, a briše se odmah pri odjavi.",
            "Kolačić s odabirom kolačića traje 1 godinu, nakon toga pitamo ponovno.",
            "Ako promijenimo tekst politike, verzija u kolačiću se ne poklapa i banner se ponovno prikazuje.",
          ]}
        />
      </LegalSection>

      <LegalSection number={5} title="Prava ispitanika">
        <LegalList
          items={[
            "Odabir možete promijeniti u svakom trenutku niže na ovoj stranici ili preko linka Postavke kolačića u podnožju.",
            "Kolačiće možete izbrisati i u postavkama preglednika, u tom slučaju banner se prikazuje ponovno.",
            "Ostala prava, pristup, ispravak, brisanje, prenosivost i pritužba AZOP-u, opisana su u Politici privatnosti.",
          ]}
        />
      </LegalSection>

      <LegalSection number={6} title="Vaše postavke">
        <p>
          Odabir se sprema lokalno u kolačić, ne u bazu, pa vrijedi za ovaj preglednik.
        </p>
        <CookiePreferences />
      </LegalSection>

      <LegalSection number={7} title="Kontakt">
        <p>
          Pitanja o kolačićima: privatnost@rentbuild.local. Povezani dokumenti:{" "}
          <Link
            href="/privatnost"
            className="font-semibold text-navy-900 underline decoration-brand decoration-2 underline-offset-2"
          >
            Politika privatnosti
          </Link>{" "}
          i{" "}
          <Link
            href="/uvjeti"
            className="font-semibold text-navy-900 underline decoration-brand decoration-2 underline-offset-2"
          >
            Uvjeti korištenja
          </Link>
          .
        </p>
      </LegalSection>
    </LegalPage>
  );
}

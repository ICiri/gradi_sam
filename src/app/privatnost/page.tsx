import type { Metadata } from "next";
import Link from "next/link";

import {
  LegalList,
  LegalPage,
  LegalSection,
  LegalTable,
} from "@/components/consent/legal-layout";
import { CONSENT_TEXT_VERSION } from "@/lib/consents";

export const metadata: Metadata = {
  title: "Politika privatnosti - RentBuild",
  description:
    "Koje osobne podatke RentBuild obrađuje, zašto, koliko dugo i koja su vaša prava.",
};

export default function PrivatnostPage() {
  return (
    <LegalPage
      title="Politika privatnosti"
      updated={CONSENT_TEXT_VERSION}
      intro="Ovdje je popisano što RentBuild stvarno prikuplja, zašto to smije i koliko dugo drži. Tekst opisuje demo okruženje platforme, bez izmišljenih obrada podataka."
    >
      <LegalSection number={1} title="Voditelj obrade">
        <p>
          Voditelj obrade je RentBuild, operater platforme za najam građevinske opreme.
          Podaci trgovačkog društva, adresa sjedišta i OIB unose se prije produkcije.
        </p>
        <LegalList
          items={[
            "Naziv: RentBuild (radni naziv projekta, pravni subjekt treba upisati)",
            "Adresa: upisati prije produkcije",
            "OIB: upisati prije produkcije",
            "Kontakt za zaštitu podataka: privatnost@rentbuild.local",
            "Službenik za zaštitu podataka: nije imenovan, procjena obveze je na pravniku",
          ]}
        />
      </LegalSection>

      <LegalSection number={2} title="Koje podatke prikupljamo">
        <p>
          Prikupljamo samo ono što nam korisnik sam unese i ono što nastane korištenjem
          platforme.
        </p>
        <LegalTable
          head={["Skupina", "Podaci"]}
          rows={[
            ["Račun korisnika", "ime i prezime, e-pošta, telefon, adresa, lozinka u obliku nepovratnog hasha, status potvrde e-pošte"],
            ["Račun najmodavca", "sve navedeno plus naziv tvrtke ili obrta, OIB, adresa preuzimanja opreme, opis djelatnosti"],
            ["Rezervacije", "odabrana oprema, datum i vrijeme početka i završetka, količina, cijena i polog u trenutku rezervacije, status, napomena korisnika"],
            ["Evidencija privola", "vrsta privole, je li dana ili odbijena, vrijeme, verzija teksta, IP adresa s koje je privola dana"],
            ["Sigurnosna evidencija", "vrsta događaja (registracija, promjena privole, zahtjev za brisanje), IP adresa, podaci o pregledniku, vrijeme"],
            ["Sesije", "identifikator sesije, IP adresa, podaci o pregledniku, vrijeme isteka"],
            ["Kolačići", "kolačić prijave i kolačić s vašim odabirom kolačića, vidi Politiku kolačića"],
          ]}
        />
        <p>
          Ne prikupljamo posebne kategorije podataka, ne kupujemo podatke od trećih i ne
          radimo profiliranje ni automatizirano odlučivanje.
        </p>
      </LegalSection>

      <LegalSection number={3} title="Svrhe i pravne osnove">
        <LegalTable
          head={["Svrha", "Pravna osnova"]}
          rows={[
            ["Vođenje računa i omogućavanje rezervacija", "izvršenje ugovora, članak 6. stavak 1. točka b Opće uredbe"],
            ["Potvrda e-pošte i promjena lozinke", "izvršenje ugovora i naš legitimni interes za sigurnost računa"],
            ["Povezivanje korisnika i najmodavca radi preuzimanja opreme", "izvršenje ugovora"],
            ["Newsletter, promocije e-poštom, dijeljenje podataka partnerima", "privola, članak 6. stavak 1. točka a, povlačenje je moguće u svakom trenutku"],
            ["Sigurnosna evidencija i sprječavanje zlouporabe", "legitimni interes, članak 6. stavak 1. točka f"],
            ["Izdavanje i čuvanje računa te knjigovodstvo", "pravna obveza, članak 6. stavak 1. točka c"],
          ]}
        />
        <p>
          Privole nikad nisu unaprijed označene. Odbijanje neobaveznih privola ne utječe na
          mogućnost rezervacije opreme.
        </p>
      </LegalSection>

      <LegalSection number={4} title="Razdoblje čuvanja">
        <LegalTable
          head={["Podaci", "Rok"]}
          rows={[
            ["Račun i profil", "do zahtjeva za brisanje, nakon toga anonimizacija onoga što nije pod zakonskom obvezom čuvanja"],
            ["Rezervacije i pripadajuće cijene", "za trajanje ugovornog odnosa, a knjigovodstvena dokumentacija u rokovima iz poreznih i računovodstvenih propisa"],
            ["Evidencija privola", "za vrijeme trajanja računa i nakon toga kao dokaz o danim privolama, bez podataka koji vas identificiraju"],
            ["Sigurnosna evidencija", "predloženo 12 mjeseci, rok potvrđuje pravnik"],
            ["Sesije", "do 7 dana od zadnje prijave, prije toga kod odjave"],
            ["Zahtjevi za pristup i brisanje", "za vrijeme obrade i nakon toga radi dokazivanja da smo zahtjev ispunili"],
          ]}
        />
      </LegalSection>

      <LegalSection number={5} title="Primatelji i izvršitelji obrade">
        <p>
          U demo okruženju podaci ne izlaze iz razvojnog sustava. Poruke e-pošte hvata
          lokalni Mailpit, ne dolaze do stvarnih primatelja. Prije produkcije ovdje treba
          navesti pružatelja poslužitelja, pružatelja usluge e-pošte i sve druge izvršitelje
          obrade s kojima se sklapa ugovor iz članka 28. Opće uredbe. Podatke ne prenosimo
          izvan Europskog gospodarskog prostora.
        </p>
        <p>
          Ako date privolu za dijeljenje podataka partnerima, ime i kontakt dijele se samo s
          partnerima navedenima u trenutku davanja privole.
        </p>
      </LegalSection>

      <LegalSection number={6} title="Prava ispitanika">
        <LegalList
          items={[
            "pravo na pristup: preuzmite kopiju svojih podataka na stranici Moj račun",
            "pravo na ispravak netočnih podataka",
            "pravo na brisanje: zahtjev pošaljite na stranici Moj račun",
            "pravo na ograničenje obrade",
            "pravo na prenosivost: izvoz je u strojno čitljivom JSON formatu",
            "pravo na prigovor na obradu koja se temelji na legitimnom interesu",
            "pravo na povlačenje privole u svakom trenutku, bez utjecaja na zakonitost obrade prije povlačenja",
            "pravo na pritužbu Agenciji za zaštitu osobnih podataka (AZOP), Selska cesta 136, Zagreb",
          ]}
        />
        <p>
          Na zahtjev odgovaramo najkasnije u roku od 30 dana. Prava ostvarujete preko{" "}
          <Link
            href="/racun"
            className="font-semibold text-navy-900 underline decoration-brand decoration-2 underline-offset-2"
          >
            stranice Moj račun
          </Link>{" "}
          ili e-poštom.
        </p>
      </LegalSection>

      <LegalSection number={7} title="Sigurnost">
        <p>
          Lozinke čuvamo isključivo kao nepovratni hash. Sesije nose httpOnly kolačić s
          politikom sameSite lax, token nikad ne završava u localStorageu. Pristup bazi je
          ograničen na aplikaciju. Sigurnosno kopiranje i postupanje u slučaju povrede
          podataka treba opisati prije produkcije.
        </p>
      </LegalSection>

      <LegalSection number={8} title="Kontakt">
        <p>
          Pitanja i zahtjevi: privatnost@rentbuild.local. Ako se odgovor ne odnosi na
          zaštitu podataka, pišite na podrska@rentbuild.local.
        </p>
        <p>
          Povezani dokumenti:{" "}
          <Link
            href="/uvjeti"
            className="font-semibold text-navy-900 underline decoration-brand decoration-2 underline-offset-2"
          >
            Uvjeti korištenja
          </Link>{" "}
          i{" "}
          <Link
            href="/kolacici"
            className="font-semibold text-navy-900 underline decoration-brand decoration-2 underline-offset-2"
          >
            Politika kolačića
          </Link>
          .
        </p>
      </LegalSection>
    </LegalPage>
  );
}

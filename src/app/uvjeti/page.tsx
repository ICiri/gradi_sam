import type { Metadata } from "next";
import Link from "next/link";

import { LegalList, LegalPage, LegalSection } from "@/components/consent/legal-layout";
import { CONSENT_TEXT_VERSION } from "@/lib/consents";

export const metadata: Metadata = {
  title: "Uvjeti korištenja - RentBuild",
  description:
    "Pravila korištenja RentBuild platforme za najam građevinske opreme, prava i obveze korisnika i najmodavaca.",
};

export default function UvjetiPage() {
  return (
    <LegalPage
      title="Uvjeti korištenja"
      updated={CONSENT_TEXT_VERSION}
      intro="RentBuild je platforma koja povezuje korisnike koji traže građevinsku opremu i najmodavce koji je iznajmljuju. Ovi uvjeti opisuju što platforma radi, a što ostaje na dogovoru između korisnika i najmodavca."
    >
      <LegalSection number={1} title="Voditelj obrade i pružatelj usluge">
        <p>
          Platformu vodi RentBuild. Puni podaci pravnog subjekta, adresa sjedišta, OIB i
          registarski podaci unose se prije produkcije. Kontakt: podrska@rentbuild.local, za
          pitanja o podacima privatnost@rentbuild.local.
        </p>
      </LegalSection>

      <LegalSection number={2} title="Što platforma jest i što nije">
        <LegalList
          items={[
            "RentBuild objavljuje oglase najmodavaca i omogućuje rezervaciju termina.",
            "Ugovor o najmu sklapaju korisnik i najmodavac međusobno. RentBuild nije strana u tom ugovoru.",
            "RentBuild ne posjeduje opremu, ne provjerava svaki stroj i ne jamči njegovu ispravnost.",
            "Preuzimanje, povrat, polog i eventualnu štetu rješavaju korisnik i najmodavac prema svom dogovoru.",
          ]}
        />
      </LegalSection>

      <LegalSection number={3} title="Račun i uloge">
        <LegalList
          items={[
            "Račun se otvara kao korisnik (rezervira opremu) ili kao najmodavac (iznajmljuje opremu).",
            "Za prijavu je obavezna potvrda e-pošte.",
            "Ulogu dodjeljuje sustav prema obrascu kojim ste se registrirali, korisnik je ne može sam promijeniti.",
            "Podaci u računu moraju biti točni, posebno kontakt telefon i adresa preuzimanja.",
            "Najmodavac unosi naziv tvrtke ili obrta i OIB jer stoje na ponudi i računu.",
          ]}
        />
      </LegalSection>

      <LegalSection number={4} title="Rezervacije, cijene i otkazivanje">
        <LegalList
          items={[
            "Cijena i polog prikazuju se u trenutku rezervacije i tada se bilježe uz rezervaciju.",
            "Rezervacija je potvrđena kad je najmodavac prihvati.",
            "Uvjete otkazivanja i eventualne naknade određuje najmodavac i navodi ih u oglasu.",
            "Plaćanje u ovoj verziji platforme ide izravno najmodavcu, RentBuild ne obrađuje plaćanja.",
          ]}
        />
      </LegalSection>

      <LegalSection number={5} title="Obveze korisnika">
        <LegalList
          items={[
            "Opremu koristiti u skladu s namjenom, uputama proizvođača i propisima o zaštiti na radu.",
            "Za rad sa strojevima koji zahtijevaju osposobljenost imati potrebnu osposobljenost i dozvole.",
            "Opremu vratiti u dogovoreno vrijeme i u stanju u kojem je preuzeta, uz uobičajeno trošenje.",
            "Štetu i zastoj prijaviti najmodavcu odmah.",
          ]}
        />
      </LegalSection>

      <LegalSection number={6} title="Obveze najmodavca">
        <LegalList
          items={[
            "Objaviti točan opis opreme, cijenu i adresu preuzimanja.",
            "Predati opremu ispravnu, s pripadajućom dokumentacijom i uputama.",
            "Održavati kalendar dostupnosti ažurnim.",
            "Poštivati dogovorene termine i pravovremeno odgovarati na upite.",
          ]}
        />
      </LegalSection>

      <LegalSection number={7} title="Zabranjeno ponašanje">
        <LegalList
          items={[
            "Objava oglasa za opremu koju ne posjedujete ili nemate pravo iznajmljivati.",
            "Lažni podaci o tvrtki, OIB-u ili adresi.",
            "Zaobilaženje platforme radi izbjegavanja pravila objave, kad se to protivi ovim uvjetima.",
            "Automatizirano prikupljanje podataka s platforme bez pisanog dopuštenja.",
          ]}
        />
      </LegalSection>

      <LegalSection number={8} title="Odgovornost">
        <p>
          RentBuild odgovara za rad platforme uz uobičajenu razinu dostupnosti razvojnog
          okruženja. Za štetu koja nastane iz odnosa najma odgovaraju korisnik i najmodavac.
          Ograničenja odgovornosti prema hrvatskom pravu i pravu potrošača mora provjeriti
          pravnik prije produkcije, jer se odredbe o ograničenju odgovornosti prema
          potrošačima ne mogu ugovoriti neograničeno.
        </p>
      </LegalSection>

      <LegalSection number={9} title="Zaštita podataka">
        <p>
          Osobne podatke obrađujemo kako je opisano u{" "}
          <Link
            href="/privatnost"
            className="font-semibold text-navy-900 underline decoration-brand decoration-2 underline-offset-2"
          >
            Politici privatnosti
          </Link>
          , gdje su navedeni voditelj obrade, podaci koje prikupljamo, svrhe i pravne osnove,
          rokovi čuvanja, prava ispitanika i kontakt. Kolačići su opisani u{" "}
          <Link
            href="/kolacici"
            className="font-semibold text-navy-900 underline decoration-brand decoration-2 underline-offset-2"
          >
            Politici kolačića
          </Link>
          .
        </p>
      </LegalSection>

      <LegalSection number={10} title="Izmjene uvjeta i prekid">
        <LegalList
          items={[
            "O bitnim izmjenama uvjeta obavještavamo e-poštom ili obavijesti u aplikaciji.",
            "Račun možete zatvoriti u svakom trenutku sa stranice Moj račun.",
            "Račun možemo deaktivirati ako se uvjeti grubo ili opetovano krše.",
          ]}
        />
      </LegalSection>

      <LegalSection number={11} title="Primjenjivo pravo, kontakt i rješavanje sporova">
        <p>
          Primjenjuje se pravo Republike Hrvatske. Prije spora pokušajte rješenje e-poštom na
          podrska@rentbuild.local. Nadležni sud i mogućnost izvansudskog rješavanja sporova
          za potrošače upisuje pravnik prije produkcije.
        </p>
      </LegalSection>
    </LegalPage>
  );
}

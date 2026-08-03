# RentBuild

Marketplace za najam građevinske opreme. Next.js (App Router) + PostgreSQL + Drizzle + Better Auth.

## Pokretanje

```bash
npm run db:up               # Postgres (localhost:5433) i Mailpit (http://localhost:8025)
npm run db:migrate          # migracije (uključuje btree_gist exclusion constraint)
npm run db:seed             # demo podaci
npm run dev                 # http://localhost:3000
```

Napomena za ovaj stroj: port 3000 zauzima drugi servis, pa se dev vrti na 3100
(`npm run dev -- --port 3100`); `BETTER_AUTH_URL` u `.env` mora odgovarati portu,
inače verifikacijski linkovi u mailovima pokazuju na krivo mjesto.

## Demo računi (dev)

- najmodavac: `provider@rentbuild.local` / `RentBuild-demo-2026`
- korisnik: `pero.peric@test.local` / `lozinka-za-test-123`
- svi mailovi (verifikacija, reset, rezervacije) hvataju se u Mailpit: http://localhost:8025

## Skripte

- `npm run db:up` : digni Postgres i Mailpit kontejnere
- `npm run db:ps` : prikaži stanje razvojnih kontejnera
- `npm run demo:up` : end-to-end pokretanje - lokalni `.env` ako nedostaje, Postgres,
  Mailpit, migracije, idempotentni seed, production build, quick tunnel i točan auth origin
- `npm run demo:status` : procesi, URL, health i provjera origin drifta
- `npm run demo:url` : ispiši samo trenutačni javni URL
- `npm run demo:down` : ugasi demo aplikaciju i tunel
- `npm run db:generate` : generiraj migracije iz `src/db/schema.ts`
- `npm run db:migrate` : primijeni migracije
- `npm run db:seed` : napuni demo podatke
- `npm run typecheck` : `tsc --noEmit`
- `npm test` : vitest (cijeli suite treba živu bazu iz compose-a)
- `npm run privacy:anonymize` : procesor prava na zaborav (`-- --grace-days=0` za odmah)

## Arhitektura

- `src/db` : schema, klijent, seed. Schema promjene idu isključivo kroz migracije.
- `src/lib/session.ts` : ugovor za dohvat prijavljenog korisnika (better-auth).
- `src/lib/booking` : cjenovni engine, pravila dostupnosti, transakcija rezervacije, mailovi.
- `src/lib/provider` : provider dashboard akcije s vlasničkim provjerama u SQL-u.
- `src/lib/privacy` : anonimizacija soft-deletanih korisnika nakon grace perioda.
- `src/components/booking/booking-panel.tsx` : kalendar i satni slotovi (Europe/Zagreb).

## Ključne tehničke odluke

- **Javni demo ide kroz production build**, ne kroz Next dev server, pa nema HMR
  WebSocket grešaka. `npm run demo:up` je end-to-end naredba: po potrebi stvara
  lokalni `.env` s generiranim auth secretom, pokreće Postgres i Mailpit,
  primjenjuje migracije i idempotentni seed, radi production build, pokreće
  Cloudflare quick tunnel, otkriva njegov nasumični hostname i zatim pokreće
  standalone aplikaciju s `BETTER_AUTH_URL` i `EXTRA_TRUSTED_ORIGINS`
  postavljenima na taj točan URL. Hostname se ne zapisuje u `.env`. Wildcard
  `*.trycloudflare.com` je namjerno odbijen jer Better Auth trusted origins
  koristi i za redirect/callback mete.
- **Dupla rezervacija je nemoguća na razini baze**: exclusion constraint
  `reservations_no_overlap` nad `tstzrange(start_at, end_at, '[)')` za aktivne
  statuse. Aplikacija hvata `23P01` i vraća poruku "Termin je upravo zauzet."
  Transakcija se ponavlja na deadlock (`40P01`) i serialization failure
  (`40001`), najviše 3 pokušaja; drizzle omata driver greške pa se SQLSTATE
  traži šetnjom po `.cause` lancu. Rijetki retry put košta 1 do 2 sekunde
  (Postgres `deadlock_timeout` je 1 s), što je svjesna cijena da kupac nikad
  ne vidi sirovu grešku baze.
- **Buffer između najmova** (`availability_rules.buffer_minutes`) je aplikacijska
  provjera: strogi preklop ostaje nemoguć u bazi, ali je buffer advisory pod
  točnom istovremenošću. Strože rješenje (constraint nad napuhanim rasponom)
  traži migraciju i stoji u backlogu; ako se ta migracija ikad uvede, ukloni
  aplikacijski pre-check u `createReservationTx`, inače buffer konflikti stižu
  kroz dva puta s dvije različite poruke.
- **DST**: dani se broje po lokalnom kalendaru (proljetni dan od 23 h je i dalje
  1 dan), sati po stvarno proteklom vremenu (naplaćuje se strojno vrijeme, ne
  oznake na satu). Sva poravnanja se uspoređuju po zidnom satu Europe/Zagreb.
- **Sve stranice su dinamičke** jer header čita sesiju. Nepoznati slug vraća
  pravi HTTP 404 s `noindex`; poznati trade-off je da se hrvatski 404 UI crta
  klijentski (bez JS-a je 404 stranica prazna), što je prihvaćeno umjesto
  `cacheComponents` prevrata rendering strategije.
- **Jedan mail transport** (`src/lib/email.ts`, nodemailer u Mailpit u devu);
  pad slanja se logira i nikad ne ruši poslovnu akciju.
- **Pravo na zaborav u dva koraka**: soft delete odmah (sve sesije srušene,
  nove nemoguće), anonimizacija nakon grace perioda kroz
  `npm run privacy:anonymize`; rezervacije ostaju kao poslovni zapis pod
  pseudonimnim ID-jem, povijest privola ostaje bez IP adresa.
- **Privole su append-only log** (`user_consents`): svaka prikazana privola se
  zapisuje s verzijom teksta, IP-jem i odlukom (true ili false), povlačenje je
  novi red s `withdrawn_at`, stari se redovi nikad ne mijenjaju.

## Napomene

- Pravni tekstovi (uvjeti, privatnost, kolačići) su NACRT i prije produkcije ih mora pregledati pravnik.
- UI copy je na hrvatskom; bez em/en crtica u tekstu (koristi običan spojnik ili preformuliraj).
- CI (GitHub Actions) vrti migracije, seed, typecheck, testove i build nad Postgres servisom.
- Produkcijska slika: `Dockerfile` (standalone output), vidi i `scripts/compose.sh` za dev kontejnere.

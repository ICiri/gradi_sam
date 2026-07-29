# RentBuild

Marketplace za najam građevinske opreme. Next.js (App Router) + PostgreSQL + Drizzle + Better Auth.

## Pokretanje

```bash
./scripts/compose.sh up      # Postgres (localhost:5433) i Mailpit (http://localhost:8025)
npm run db:migrate           # migracije (uključuje btree_gist exclusion constraint)
npm run db:seed              # demo podaci
npm run dev                  # http://localhost:3000
```

## Skripte

- `npm run db:up` : digni Postgres i Mailpit kontejnere
- `npm run db:generate` : generiraj migracije iz `src/db/schema.ts`
- `npm run db:migrate` : primijeni migracije
- `npm run db:seed` : napuni demo podatke
- `npm run typecheck` : `tsc --noEmit`
- `npm test` : vitest

## Arhitektura

- `src/db` : schema, klijent, seed. Schema promjene idu isključivo kroz migracije.
- `src/lib/session.ts` : ugovor za dohvat prijavljenog korisnika (implementira auth tok).
- `src/components/booking/booking-panel.tsx` : ugovor za booking panel (implementira booking tok).
- Duplu rezervaciju sprječava Postgres exclusion constraint nad `tstzrange(start_at, end_at)`;
  vidi migraciju `drizzle/*_booking_constraints.sql`. Aplikacijski kod se na to smije osloniti.

## Napomene

- Pravni tekstovi (uvjeti, privatnost, kolačići) su placeholderi i prije produkcije ih mora pregledati pravnik.
- UI copy je na hrvatskom; bez em/en crtica u tekstu (koristi običan spojnik ili preformuliraj).

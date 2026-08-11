# Gradi Sam — project context

Last consolidated: 2026-08-10

## Sources of truth

- Implementation: this repository (Next.js 16, React 19, TypeScript).
- Historical product/design archive:
  `C:\Users\Legion\OneDrive - Emil Frey Group\Slike\Snimke zaslona\rent a oprema\najam-gradevinske-opreme\najam-gradevinske-opreme`
- Latest visual reference supplied in the current conversation:
  `C:\Users\Legion\Downloads\ChatGPT Image Jul 30, 2026, 06_22_34 PM.png`

The historical archive contains:

- `conversation.json` — exported ChatGPT conversation.
- `session-backup.jsonl` — complete session backup.
- `share-page-capture.html` — captured shared conversation page.
- `manifest.json` — mapping between conversation nodes and saved assets.
- `assets/` — uploaded references, generated desktop/mobile mockups, design
  system board, category sheet, and individual equipment images.

Do not modify or delete the archive. Read it when a decision is unclear.

## Product

Gradi Sam is a Croatian marketplace for renting construction equipment.
Visitors can browse equipment without signing in. Authentication is required
when they attempt to reserve equipment or publish/manage equipment.

Primary account roles:

- Customer (najmoprimac): browses and reserves available equipment.
- Provider (najmodavac): publishes equipment, defines hourly or daily pricing,
  location, availability, deposit/rules, and manages reservation requests.

Core booking behavior:

- Equipment is priced either per hour or per day, as configured by its provider.
- The availability calendar exposes selectable free hours or days.
- The booking total is calculated from the selected period.
- A reservation attempt by a signed-out visitor redirects to customer sign-in.
- Provider-only actions must be authorization-protected, not merely hidden in
  the UI.

Privacy and security requirements discussed from the beginning:

- Strong authentication, session handling, authorization, and rate limiting.
- GDPR-aware registration and consent records.
- Required acceptance of terms/privacy must be separate from optional
  newsletter/marketing and third-party-data consents.
- Cookie preferences must be granular.
- Account erasure must use a controlled soft-delete/anonymization workflow
  while preserving records that must legally remain.

The repository already contains auth, consent, privacy, provider, booking,
availability, audit, and rate-limit modules. Preserve those foundations.

## Visual direction

The selected direction is a premium but practical construction marketplace:

- Dark navy, white/light gray, and construction yellow/orange.
- Strong industrial photography with clean marketplace UI.
- Large typography, generous spacing, rounded controls, and restrained shadows.
- No decorative human figure in the hero.
- Desktop and mobile must feel like the same product, not separate themes.

The current design tokens in `src/app/globals.css` are aligned with this:

- navy 900: `#081220`
- navy 800: `#111827`
- navy 700: `#1f2a3a`
- brand yellow: `#f4b400`
- bright yellow: `#ffc400`
- surface: `#f3f4f7`
- muted text: `#667085`

## Homepage target

The newest visual reference is the large RentEquip-style landing page supplied
on 2026-07-30. Reproduce its composition and quality with real Croatian copy,
application routes, and data. `RentEquip` is currently a provisional visual
wordmark selected for the redesign preview, not an approved technical or legal
rename; internal RentBuild identifiers remain unchanged pending name clearance.

Desired structure:

1. Header with logo/navigation and sign-in entry.
2. Full-width photographic construction-site hero.
3. Strong Croatian headline and short supporting copy on the left.
4. Search controls for equipment/location and the booking period.
5. A large featured equipment visual on the right.
6. Browse-by-category section using isolated equipment images without card
   borders or heavy image backgrounds.
7. Trust/service benefits.
8. Additional real marketplace sections as supported by application data.

## Hero image/carousel decision

The hero must not swap one complete photograph for another. That would make the
sky, cranes, buildings, ground, lighting, and crop visibly jump.

Build it as independent layers:

1. One fixed, wide construction-site background with no foreground machine.
2. A separate transparent PNG/WebP cutout for each featured machine.
3. Static copy/search UI above those visual layers.

Only the foreground machine changes. Use an overlapping crossfade of roughly
700–900 ms, with identical image bounds and ground alignment. Preload the next
image so there is no blank frame or flash. Respect
`prefers-reduced-motion`.

Carousel content must come from active equipment that is genuinely immediately
available, rather than a permanently hard-coded marketing list. Each slide may
show the equipment name, location, price, availability badge, and a link to its
detail/reservation flow.

Use one strong, slightly angled yellow/black construction-tape accent on both
desktop and mobile. Its exact Croatian copy is `DOSTUPNO ODMAH`, and its
English copy is `AVAILABLE NOW`; the older `PREUZMI ODMAH` concept is
superseded. Render localized text rather than baking copy into an image. Keep it
legible and outside the changing machine layers so it does not jump with the
carousel.

The first/right-side machine should resemble the reference composition:

- large yellow backhoe loader/excavator-style machine;
- three-quarter view;
- visually grounded on the construction surface;
- similar scale and placement to the supplied reference;
- lighting, contrast, and shadow matched to the fixed background.

## Browse by category

Category items should look like isolated catalog equipment:

- transparent/clean background;
- no visible image card border;
- only a subtle grounding shadow where useful;
- equipment image approximately 10–15% larger than the earliest mockups;
- restrained hover lift/scale;
- category name and real available-equipment count below;
- horizontal scroll or a compact responsive grid on small screens.

Historical individual category assets exist for:

- backhoe loader
- concrete mixer
- forklift
- generator
- mini excavator
- skid steer

The repository currently also has category images under
`public/images/categories/`. Inspect quality before reusing either set.

## Responsive behavior

- Desktop: hero copy/search left, featured equipment right.
- Tablet: preserve hierarchy while reducing hero image dominance.
- Mobile: compact navigation, readable copy, vertically arranged search fields,
  carefully cropped/scaled equipment, and horizontally scrollable categories
  where appropriate.
- Do not let the equipment overlap critical copy or controls.

## Language, theme and date search decisions

- The public marketplace and shared shell support Croatian and English.
- A persisted HR/EN switch overrides browser language. Croatian, Bosnian,
  Serbian, Slovenian, and Macedonian browser languages initially resolve to
  Croatian; other browser languages resolve to English.
- Croatian route paths and query parameter names remain stable in both display
  languages. Internal identifiers are not renamed as part of display localization.
- Account, legal, consent, and najmodavac workflows remain Croatian until their
  translations receive a complete product and legal review.
- Mobile first visit defaults to dark.
- Desktop first visit follows `prefers-color-scheme`.
- A manual light/dark choice persists and overrides automatic behavior on every
  viewport until changed again.
- Hero pickup and return controls are functional date-only catalogue filters,
  not decorative fields. Exact hourly slots remain on the equipment detail
  page.
- Daily equipment must be free for the selected calendar-day range; hourly
  equipment must have at least one legal minimum-duration slot on every selected
  date.

Historical visual references:

- `assets/gen-desktop-web-mockup-jul.png`
- `assets/gen-mobile-mockup-jul.png`
- `assets/gen-design-system-board.png`
- `assets/gen-desktop-landing-construction.png`
- `assets/upload-web-ui-reference.png`
- `assets/upload-mobile-ui-reference.png`

## Historical Flutter discussion

The archived conversation later explored how the same concept could be built
with Flutter Web, Riverpod, go_router, and Supabase. That was a planning branch,
not the current implementation choice. This repository is already a developed
Next.js application. Do not migrate it to Flutter unless the user explicitly
requests a migration.

## Current next step

Before implementing the redesigned homepage:

1. Audit the existing hero, header, category tiles, query data, and responsive
   behavior.
2. Prepare a fixed hero background without a foreground machine.
3. Prepare consistent transparent foreground equipment images.
4. Connect the hero carousel to real immediately-available equipment.
5. Match the supplied desktop composition and validate desktop/mobile states.
6. Run lint, typecheck, tests, and a production build in proportion to the
   changes.

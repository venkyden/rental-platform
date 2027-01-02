# Landing page and smart search — Feature Dossier

Self-contained reference for the home page (`/`), the trust page (`/trust`) and the
sentence search. Read this before changing any of them. New feature = new conversation.

Last updated: 2027-01-02 (shorter home page: city tiles, one open stop, questions).

## Rules and checklist (carry-forward)

Copy, set by the founder (see also `CLAUDE.md`, "Direction update — 2026-10-06"):

- No promises on Roomivo's behalf, and no claims about the market or a named competitor.
- Say plainly what Roomivo does and does not do, and what to do when something goes wrong.
  This replaces the earlier rule against showing limits.
- The story of the founders' arrival is true: add no detail, name nobody, and write "the
  platform", never its name.
- Never name the state tenant-file service. Visale may be mentioned as free guidance.
- Price: EUR 99 for a tenant, for one rental; EUR 0 for landlords. Nothing is charged yet and
  the page says so. Do not say when it will be charged. Do not write "optional".
- Describe only what the product does today.
- No invented theme, cartoon or posed model. Logo gold, black, white, Playfair headings, and
  ordinary street photos of student cities with a plain caption.
- Do not change `Navbar.tsx` or `LandingFooter.tsx` unless asked.
- No stock photos of homes. Stock photos of students are acceptable.

Engineering:

- Every string goes through `t()` with keys in both dictionaries of `lib/i18n.ts`;
  `e2e/i18n_parity.spec.ts` must pass.
- The page must render with no backend: listings appear only at three or more real ones.
- Check both audiences, both languages, 320px to 1920px, reduced motion and keyboard use.
- `e2e/landing.spec.ts` checks the copy rules against every `landing.home` string in both
  dictionaries. Extend that test when a rule is added.
- Text on the logo gold (`bg-gold`) is always ink; white or gold text fails contrast there.

## What exists

Paths are relative to `frontend/` unless they start with `backend/`.

- `app/page.tsx` — Navbar, `HomeExperience` (with `FeaturedListings` inside), footer.
- `components/landing/home/HomeExperience.tsx` — the hero: audience switch, search, three
  short facts, and for tenants a headline that names a new city every four seconds with its
  photo and example search. Pointing at a city tile or using the search stops it; it never
  starts with reduced motion, and the landlord headline stays still. Each tile links to the
  search for its city. Screen readers get one stable headline.
- `components/landing/home/SmartSearch.tsx` — the sentence search.
- `components/landing/home/Route.tsx` — the walkthrough: a gold line from the logo through
  five stops, a different route for each audience, one stop open at a time. One phone beside
  the line follows the open stop; on small screens each stop carries its own. Native
  `<details>`, so the stops open without JavaScript. It answers what each side worries about
  and never says "why us" or mentions a competitor.
- `components/landing/home/screens.tsx` — the phone drawings, one per stop. Invented content;
  one labelled image each for screen readers. Set a text colour on every `<p>` in them: the
  site-wide paragraph colour otherwise wins over the phone's.
- `components/landing/home/sections.tsx` — the quick answer under the hero (guarantor for
  tenants, who will write for landlords), price, limits, the founders' story (also About us),
  questions, a last call and the door to the other side. The founders' student status and
  their supporters (Audencia, Pépite, the ministry) are not mentioned in these sections
  (founder, 2027-01-02).
- Habits taken from other rental sites (founder's request, 2027-01-02): three facts under the
  search, a bold lead then one line in lists, questions in the visitor's own voice, "free" on
  the landlord button, one last call at the end. Ideas only: no text, photo or artwork was
  copied. Left out: payment held until move-in, rent guarantees, price promises, user numbers,
  reviews and "safe", which Roomivo does not offer or cannot show.
- `public/images/cities/` — CC0 photos from Wikimedia Commons: "Un tramway Allée d'Orléans à
  Nantes en mars 2023", "Rue Claude-Tillier (Paris) en février 2023", "Rue Tronchet à Lyon
  (juin 2019)" (Benoît Prieur); "Rue Basse, Lille, 2024", "Rue Vital-Carles, Bordeaux, 2015" (DimiTalen); "Toulouse - Gare Matabiau"
  (Frédéric Neupont); "2025-01-02 Regio 2N, Rennes (2)" (RAIL P); "Tramway ligne 1 à
  Montpellier" (Gabriel from92).
- Deposit help text: article 22 of the law of 6 July 1989 (one month, two with damage).
- `components/landing/FeaturedListings.tsx` — up to six of the twelve newest active
  listings; renders nothing below three, while loading, or when the API fails.
- `lib/smartSearch.ts` — `parseSearch`, `toSearchUrl`, `suggestCities`, `formatMonth`.
  Deterministic, local, English and French. Understands place (known city, district of
  Paris, Lyon or Marseille, typed postcode, or free text), home type, bedrooms, bathrooms,
  budget, furnished, flatshare, amenities, move-in month and length of stay. A filter the
  visitor rules out ("without parking") is not applied.
- `app/search/page.tsx` — reads `q`, `typology`, `furnished`, `colocation`, `max_rent`,
  `bedrooms`, `bathrooms`, `amenities`, `from`, `months`; shows the last five as removable
  chips; Reset clears them; a failed load shows an error with a retry.
- URL to API (`GET /properties`): `q` to `city` (substring of city, postcode or address, 3+
  characters; a district is sent as its postcode), `bedrooms` to `bedrooms` (minimum),
  `bathrooms` to `bathrooms_min`, `months` to `min_duration_months`, `from` (YYYY-MM) to
  `available_by` (last day of that month), `amenities` repeated.
- `backend/app/routers/properties.py` — filters `bathrooms_min` (a listing with no count
  is treated as one bathroom), `min_duration_months` (flexible listings kept),
  `available_by` (undated listings kept). Malformed or oversized values are ignored.
- `app/trust/page.tsx` — `CredentialLayerSection` with the verify-by-code box.
- `lib/i18n.ts` — key groups `landing.home.*` and `search.smart.*`, in both dictionaries.
- `app/sitemap.ts` lists `/search` and `/trust`. `app/globals.css` has the `font-display`
  and `paper-grain` utilities. `app/icon.svg` is the gold mark. Self-hosted Playfair
  Display in `public/fonts/` (OFL).
- Deleted in PR #86: `SearchHero`, `ValuePropSection`, `HowItWorks`,
  `FrenchComplianceSection`, `DualCTA` and the three stock apartment images.
  `CredentialLayerSection` was kept and is now used by `/trust` only.

## Tests

- `e2e/landing.spec.ts` — content for both audiences, the changing headline, copy rules over
  both dictionaries, smart search behaviour and announcements, hostile input, malformed URL
  parameters, chip removal, the error state, the listings block, French completeness, language
  switch, overflow and clipped text at seven widths, reduced motion, keyboard, broken images,
  rendering without JavaScript.
- `e2e/smart_search.spec.ts` (18) — the parser: negations, ranges and lower bounds,
  districts and postcodes, end months, ambiguous words, hostile input, and the landing
  page's own examples in both languages. No browser.
- `e2e/i18n_parity.spec.ts` (3) — every key exists in both dictionaries. No browser.
- `backend/tests/test_typology_filters.py` (26) — the list filters, with the generated SQL
  checked, and hostile values.
- `backend/tests_integration/test_listing_filters.py` (5) — the same filters against real
  rows in Postgres.
- 2026-10-07, on the development machine: 55 Playwright tests, each run on Chromium,
  WebKit and mobile Chrome = 165 passes; 82 backend unit tests in four files
  (`test_typology_filters`, `test_properties`, `test_property_edge_cases_stress`,
  `test_colocation`), not the whole suite; 5 integration tests; `next build` and `tsc`
  clean.
- Not confirmed on the development machine: `interaction_smoothness.spec.ts` ("no unhandled
  console errors during landing page interaction"), `qa_navigation_smoothness_regression.spec.ts`
  ("Standard page navigation produces no unhandled runtime console errors") and
  `qa_interactive_surfaces.spec.ts` ("Zero console error logs during standard page
  navigation"). They fail there because the local backend refuses the test port's origin
  (CORS); the console output shows no other error. CI runs them against its own backend.

## Known limits and open items

- The search understands English and French only. Any-language interpretation is WS-6 in
  the roadmap.
- The city list in `smartSearch.ts` is a fixed set of student cities. Any other place is
  taken from what is left of the sentence once filters and filler words are removed, so an
  unrecognised phrase can end up as the place. The result is cut to 60 characters.
- Only the first bare number is considered as a budget. A lower bound ("at least 500") is
  ignored, because the search has no minimum-rent control from the sentence.
- A negated filter is dropped, not inverted: "without parking" does not exclude listings
  with parking.
- "Nice" and "Tours" are read as cities only after a preposition or at the end of the
  sentence.
- French copy was written without a native review.
- Without JavaScript the page is in the markup but stays invisible: the site-wide page
  transition in `app/template.tsx` starts every route at zero opacity. Inside the landing
  component the headline and stops no longer depend on an animation. Roadmap open
  decision 7.
- The existing navbar's wordmark and "Get started" button touch at 390px. Not changed, by
  instruction.
- Roadmap: `docs/superpowers/plans/2026-10-06-ecosystem-roadmap-master.md`.

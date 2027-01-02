# Blog: design (founder, 2 January 2027)

**Why.** A page that opens people's eyes, useful even to someone who never signs up. Trust in
Roomivo comes first; using it comes after.

**What the founder decided.** Roomivo does not write articles. The blog gathers references and
links from official bodies and the press, for tenants and for landlords. For landlords, the
theme is the growing number of people who come to France: a new market.

**Parts.**
- `frontend/lib/blog/` (`tenants.ts`, `landlords.ts`): every link, its source, its language, and one line saying what the
  reader will find, in French and English.
- `frontend/app/blog/`: `/blog` goes to `/blog/fr`; `/blog/fr` and `/blog/en` are separate
  addresses, readable without JavaScript and listed in the sitemap.
- The language button in the menu moves to the other address.

**Rules for a link.**
- Open the page and read it before adding it; the line must match what it says.
- Official bodies, public services, universities and the press. No competitor, no commercial
  blog, and never the state tenant-file service by name.
- Say which language the page is in. Never copy its text.
- Update `CHECKED` when all the links have been opened again.

**Left out on purpose.** "More foreign workers are coming": first residence permits for work
fell by about 13% in 2025 (Interior Ministry). The growth is in students, so the page says
students.

**Another way considered.** Articles written by us (first version, dropped by the founder on
the same day), and an editor in the admin panel (worth it once links change every week).

**Checks.** `frontend/e2e/blog.spec.ts`.

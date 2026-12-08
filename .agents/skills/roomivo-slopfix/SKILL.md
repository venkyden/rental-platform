---
name: roomivo-slopfix
description: Use to shrink and de-slop the Roomivo codebase (venkyden/rental-platform) or any AI-grown repo — baseline scan, behaviour inventory, duplicate consolidation, library swaps, dead-code removal, and anti-bloat guardrails in CLAUDE.md and CI. Triggers: slopfix, deslop, reduce code, refactor bloat, duplication.
---

# Roomivo Slopfix

Reverse-engineered from the Slopfix service method (odra.dev/slopfix): *inventory first, measure in code lines, cut duplication, swap hand-rolled code for libraries, rebuild what can't be saved, leave guardrails.* The agent proposes, a human decides. "The agent doesn't get a vote."

## Hard rules
1. **No behaviour change.** Every cut must keep each inventoried screen and endpoint working. Not sure? Don't cut; list it.
2. **No code golf.** Lines are counted non-blank, non-comment. Don't compress code, don't merge statements onto one line, don't delete comments that explain *why*, don't delete tests to hit a number.
3. **Compliance code is frozen unless a founder approves the specific change:** `fr_2ddoc.py`, `mrz.py`, `credential.py` (signing/expiry), `identity*.py`, `esign.py`, `lease_models/`, `lease_rules.py`, `lease_legality.py`, `lease_templates.py` (Décret 2015-587 model), `french_compliance.py`, `guarantor_compliance.py`, GDPR purge/consent code, and every user-facing "does not prove" disclosure. Simplifying them is allowed only with tests already covering the behaviour and an explicit yes.
4. **CLAUDE.md boundaries table wins.** Never reintroduce matching/recommendation, fund handling or success fees while cleaning.
5. **One concern per commit, one theme per PR.** Small, bisectable batches (≤ 5 files), each reviewed before the next.

## Phase 0 — Free analysis (go / no-go)
```
python3 scripts/slop_scan.py <repo> --json slop-baseline.json
```
Read: total code lines by language, duplicated-lines share, duplicate file pairs, oversized files (> 250 lines), helpers defined in several files. Then sample-read the top 10 hotspots yourself. The scanner only finds candidates; reading the code decides.
Output: a one-page verdict with a **reduction target** (e.g. "80.7k → 66k code lines, same functionality"), the 5 biggest cut themes with estimated lines each, what's frozen, and the risks. Walk away (say so) if the realistic target is under ~10%.

## Phase 1 — Inventory (the safety net)
```
python3 scripts/inventory.py <repo> --out INVENTORY.md
```
Lists every Next.js screen and FastAPI endpoint as a checklist. Fill in "Expected behaviour" for each one (one line, observable: inputs → visible result / status code / side effect). Mark which ones existing tests (pytest, Playwright) already cover. For any uncovered behaviour that a planned cut touches, **write the narrowest test first** and get the suite green on the unchanged base. A test already red before you start goes on a baseline-red list: excluded from proof, neither fixed nor deleted in this pass.

## Phase 2 — Cut, in this order (biggest safe wins first)
1. **Dead code**: modules no router/page imports, ad-hoc scripts at repo/backend root (`check_*.py`, `test_*.py` outside `tests/`, `repro.py`…), disabled features. Move to `scripts/archive/` or delete. Disabled-by-decision code (e.g. `matching_service.py`) needs a founder call: it's dead weight and also a compliance liability to keep in the repo.
2. **Consolidate duplicates** (the "fourteen date formatters → one" move): repeated status styles, upload handlers, test fixtures (`override_db`, `make_client` → `conftest.py`; Playwright `clearSession`/`mockAuthSession` → shared fixture), copy-pasted page sections (lease pages, legal pages, property create/edit steps).
3. **Library / platform swaps**: replace hand-rolled code with an existing dependency or the stdlib/platform (e.g. a custom haversine already duplicated in `utils/location.py`; form state → the form lib already in use; date formatting → `Intl`).
4. **Split oversized modules** (> 250 code lines) along real seams: router → service layer, page → components. Splitting doesn't reduce lines; do it only where it removes duplication or unblocks a cut.
5. **Distill and rebuild**: where a part is unsalvageable, write its behaviour from the inventory, then rebuild it small against those tests.
6. **Data, not code**: very large constant tables (e.g. `frontend/lib/i18n.ts`) move to locale JSON files. Report them separately: this is structure, not a reduction claim.

For each batch: propose diff → human approves → apply → run pytest + Playwright smoke + `slop_scan.py` → tick the inventory rows touched → commit.

## Phase 3 — Verify
- Full test suites green (except baseline-red), Playwright smoke on the core flows (register/login, verification upload, dossier share, lease generation, e-sign).
- Every inventory row ticked.
- Re-run the scan; report before/after code lines, duplication share, oversized-file count, and % of target hit.

## Phase 4 — Guardrails (so the slop doesn't grow back)
- **CLAUDE.md**: add an "Anti-bloat rules" section: search for an existing helper before writing one; no new file over 250 code lines without a reason in the PR; shared fixtures live in `conftest.py` / `e2e/fixtures`; no ad-hoc scripts outside `scripts/`; delete code you replace in the same PR.
- **CI** (`.github/workflows/ci.yml`): commit `slop-baseline.json` and add a step
  `python3 .claude/skills/roomivo-slopfix/scripts/slop_scan.py . --check slop-baseline.json`
  (fails if duplication rises > 0.5 pt or a new file crosses 250 lines). Refresh the baseline only in cleanup PRs.
- **Lint**: Ruff with `F401` (unused imports), `F841` (unused variables), `ERA` (commented-out code), `C901` (complexity); ESLint `no-unused-vars`, `import/no-duplicates`, `max-lines`.
- **Warranty habit**: for two weeks after a cleanup, every bug report is first checked against the cleanup diff.

## Output format
1. Verdict and target (Phase 0) · 2. Inventory file · 3. Batch plan (theme, files, estimated lines, risk) · 4. Per-batch diffs with test evidence · 5. Before/after numbers · 6. Guardrail PR.

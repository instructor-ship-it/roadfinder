# Roadfinder – TC Work Zone Locator

Instructions for Claude working in this repository. Read this first in every session.

## What the app is

A phone-first web app (PWA) for traffic controllers and traffic management staff in Western
Australia. It finds roads and SLKs from GPS or by search, builds work zone reports
(speed zones, signage corridor, intersections, amenities, weather), and carries a document
library (AGTTM, MRWA Code of Practice, TMPs/TGS diagrams, WHS documents, MRWA banner alerts)
with an AI Q&A assistant (Claude) that answers from those documents. Tools include Mark SLK,
Cycle Timer, Traffic Counter, Event Logger and AfterCare. Most features work offline.

The owner, John, works in WA traffic management and is not a professional developer. Explain
changes in plain language, and say clearly when something needs his decision.

## Stack and where things are

- Next.js 16 (App Router), React 19, TypeScript, Tailwind 4, bun. Hosted on Vercel.
- `src/app/` pages and API routes · `src/components/` UI · `src/lib/` shared logic
  (`offline-db/` IndexedDB, `claude.ts` Claude API, `library-search.ts` AI page search)
- `public/` everything the app serves: `public/library/` documents (`registry.json` lists them),
  `public/library/alerts-data/` banner alerts, `public/data/` offline road data, `public/sw.js` service worker
- `data/library-text/` page text of the library PDFs and the banner alerts for the AI Q&A
  (built by `scripts/build-library-text.py`)
- `data/banner_alerts/inbox/` new banner alert PDFs waiting to be filed
- `docs/` project documentation · `.ai-context/` domain reference (MMS/TGS rules, banner alerts, MRWA GIS layers)
- `e2e/` Playwright tests (MRWA calls are mocked in `e2e/fixtures/`) · `src/**/__tests__` unit tests (vitest)

## How to work

1. **Branches.** `main` is live: Vercel deploys every push to it. Make larger changes on a
   branch and open a pull request – GitHub runs CI (lint & build, type check, unit tests, E2E)
   on pull requests and on `main`. `backup-stable-v1.41.3` is a frozen backup; don't change it.
2. **Before committing:** `bun run lint`, `bun run typecheck`, `bun run test`. Run
   `bun run test:e2e` for changes to pages the E2E tests cover.
3. **Version every change.** Patch for fixes, minor for features. Use
   `bun run bump <patch|minor> "Title" "Fixed: …" "Added: …"` – it updates `package.json`,
   `SettingsDrawer.tsx` (`APP_VERSION`), the README badge, `PROJECT_CONTEXT.md`, `worklog.md`,
   both `RC1_Test_Checklist.md` copies, adds the `CHANGELOG.md` entry and the "(Current)"
   history entries in README and PROJECT_CONTEXT, then runs the version check. Add `--dry-run`
   to preview. Afterwards add any extra technical detail to the PROJECT_CONTEXT entry by hand.
4. **Keep docs in step** with the change: README, CHANGELOG, PROJECT_CONTEXT, the relevant
   `docs/` files, and the in-app manual (`src/app/manual/page.tsx`) for anything users see.
5. **Check it on a phone-sized screen** (about 412 px wide) for UI changes. The app is dark
   themed; cards default to light text.
6. **Secrets:** never commit keys or tokens. The app has no Claude key of its own: each user
   enters theirs in Settings and the phone sends it with each question. (`ANTHROPIC_API_KEY` in
   Vercel would be used as a fallback, but it is deliberately not set – anyone could then spend
   it.) The accuracy check uses the GitHub secret `CLAUDE_API_KEY`. `.env*` files are git-ignored.
7. `.gitignore` ignores `*.py` – add Python scripts with `git add -f`.
8. A pre-commit hook runs ESLint and Prettier on staged files.

## Regular tasks

- **Library documents:** add the PDF under `public/library/`, add it to `registry.json`, then
  run `python3 scripts/build-library-text.py` so the AI Q&A can search it.
- **New TMP revision:** `python3 scripts/build-tmp.py --pdf <TMP.pdf> --revision N --effective "Month YYYY" --expiry "Month YYYY"`
  rebuilds `public/library/mrwa/tmp/` (single pages, previews, catalog, contents, TGS index) and prints
  what changed against the old TGS index and anything to check. Then split the full PDF into parts
  under 100 MB (qpdf), update the two `mrwa-tmp-wheatbelt-0922-part*` registry entries (file, pages,
  `firstPage`, version), check TMP page numbers in `MMS_Frame_Layouts.json` and run
  `python3 scripts/build-library-text.py`.
  Then run `python3 scripts/check-swms-register.py` (needs `pip install pdfplumber`): it lists
  risk register items that changed, so `tmp_risk_register` in `public/data/swms-data.json` (the
  SWMS builder) can be updated.
- **Banner alerts:** put PDFs in `data/banner_alerts/inbox/`, run
  `python3 scripts/banner_alerts.py add`, then `review` and set each new alert's
  `tc_relevance` (direct/indirect + subcategory + reasoning) by reading it, then
  `python3 scripts/build-library-text.py --alerts` so the AI Q&A sees the update. Details:
  `.ai-context/banner-alert-workflow.md`.
- **MRWA / OpenStreetMap data:** GitHub → Actions → "Refresh Main Roads data" → Run workflow
  (`.github/workflows/refresh-mrwa-data.yml`): runs by hand or on its own monthly (2nd, 04:17 Perth); downloads everything (`download:*`), checks it
  with `scripts/check-data-refresh.mjs` (record counts against the committed copy, file size,
  points in WA, and whether the records changed – a PR is opened only if they did), rebuilds the road regions, road list and `public/data/manifest.json` (regions and file
  sizes for the phone's download), runs the unit tests and opens a pull request. Locally: `bun run download:all`, `node scripts/check-data-refresh.mjs`, then
  `node scripts/build-road-regions.mjs`, `node scripts/build-road-list.mjs` and
  `node scripts/build-data-manifest.mjs`. Phones get the data from Settings → Offline Data
  (tick regions → Update Data), served from `public/data/`; the service worker doesn't cache
  these files.
- **Main Roads map server:** server routes call it through `src/lib/mrwa-arcgis.ts` (time limits,
  skip-after-failure, fallback to Main Roads' ArcGIS Online copy of the road network and its
  online intersections layer (`intersections-copy.ts`), offline files for speed zones/pavement/traffic). Use that module for any new Main Roads query.
- **AI Q&A accuracy:** questions with known answers are in `src/lib/qa-accuracy-cases.json`.
  `src/lib/qa-accuracy.test.ts` (part of `bun run test`, free) checks the search finds each
  answer page; after changing the search, the prompt or the library, also run the full check
  (GitHub → Actions → "Q&A accuracy check", which needs the repository secret `CLAUDE_API_KEY`,
  or `CLAUDE_API_KEY=… node scripts/qa-accuracy.mjs`; about US$1 with Opus). The app has no
  server key in Vercel – each phone sends its user's own key. Add a case whenever a wrong answer is found – check the fact against the page first.
- **Package updates:** Dependabot opens grouped update pull requests every Monday (`.github/dependabot.yml`, ecosystem `bun`, so `bun.lock` is updated; major versions are left out – try those on their own branch). Use bun, not npm: there is no `package-lock.json`. After updating `react-pdf`/`pdfjs-dist`, copy
  `node_modules/pdfjs-dist/build/pdf.worker.min.mjs` to `public/pdfjs/` (a unit test checks).
- **Claude prices** for the cost estimates are in `CLAUDE_PRICES_USD` in `src/lib/claude.ts`.

## Domain rules – don't guess

- **MMS frames and TGS layouts:** read `docs/MMS_Frame_Logic.md` and
  `docs/MMS_Frame_Layouts.json` before answering or coding anything about them. Key rules:
  no blank plates (match frame size to plate count); ROAD WORK AHEAD is one plate; the lowest
  speed frame gets REDUCE SPEED on plate 3 and departure messaging on the reverse;
  "XX AHEAD" comes before the regulatory XX sign.
- **Standards:** AGTTM (Austroads), AS 1742.3, MRWA Code of Practice and MRWA TMP/TGS
  diagrams (RF series). On WA roads the MRWA requirement comes first.
- **SLKs:** TC zone = work zone ±100 m; signage corridor ±700 m. True Left = increasing SLK,
  True Right = decreasing SLK.
- **MRWA GIS:** check `.ai-context/mrwa-gis-datasets.md` for known services and layers.
  Intersection names come from Layer 6 (`NODE_DESCR`); roads and SLKs from Layer 17. Set
  `resultRecordCount` high enough for radius queries (default is often 50).
- **Banner alerts** are MRWA safety notices (Red/Amber preliminary, Grey final, Blue/Purple
  advice) – not the live Travel Map alerts described in `docs/MRWA_Banner_Alerts_Library.md`.

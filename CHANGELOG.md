# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.59.0] - 2026-12-22

### Added

- all 97 items of the TMP Rev 7 generic risk register (was 19), each mapped to the work activities it applies to
- activities for rail level crossings, pedestrians and cyclists, and detours/turning restrictions/events

### Fixed

- 3.2.8.2 carried 3.2.8.3's controls; risk matrix consequence labels were upside down; activity cards counted TMP references, not risks

---

## [1.58.0] - 2026-12-22

### Added

- SWMS builder picks banner alerts by hazard type (one per incident, newest first) instead of word matches
- Toolbox talk card with the four most recent relevant incidents
- Travel to and from Site activity with WorkSafe WA Working Hours CoP controls

### Fixed

- SWMS TMP risks now quote TMP Rev 7 (were Rev 6) and come only from each activity's TMP sections
- custom hazards and include/exclude choices are kept when activities change

---

## [1.57.3] - 2026-12-22

### Fixed

- two Red alerts and their Grey finals were not linked (57872 with INC-0003, 39234 with 39231), so the same incident showed twice as open

---

## [1.57.2] - 2026-12-22

### Added

- 24 MRWA banner alerts from Main Roads' email of 1 December 2026 (17 Red, 7 Grey; incidents April–November 2026), read and tagged for TC relevance – 4 direct: Traffic Controller's finger crushed loading cones onto a ute (INC-0752), Traffic Escort Warden neck injury (INC-0234), Incident Response worker's back lifting cones (INC-0616), member of public on the wrong side approaching a sidetrack (INC-0766). Each alert's details now show where it was received

### Fixed

- Grey notices INC-0002 and INC-0056 linked to their Red notices 57935 and 57937 (numbering changed mid-investigation); titles that start on the line above their label are read in full
- Incident dates written like "30th September" were misread: INC-0752 and three older alerts (INC-0001, 39933, 26235) now have the dates on their notices

---

## [1.57.1] - 2026-12-22

### Fixed

- Dependabot's automatic update pull requests failed every check because they updated npm's lock file, not bun's – Dependabot now uses bun, npm's unused package-lock.json is removed, and major versions (such as TypeScript 7) are left out of the routine updates
- GitHub's check steps moved to versions that run on Node.js 24 (Node.js 20 is being retired)

---

## [1.57.0] - 2026-12-18

### Added

- Settings → Offline Data and Connection status show the date of the Main Roads data in the app and on the phone – 'Up to date' or 'Newer data available – tap Update Data'
- Connection status shows when Main Roads last changed roads, intersections and speed zones, where their server gives it
- the Main Roads data refresh runs on its own monthly and opens a pull request only when the data actually changed

### Fixed

- debug info showed 'Version: 4.0'; it now shows the app version, the Road ID list count, the Main Roads data date, the regions chosen, the last download result, data source toggles and a connection summary

---

## [1.56.0] - 2026-12-18

### Added

- choose which regions to keep on the phone in Settings → Offline Data, with the size of each (all of WA is about 217 MB; Metropolitan alone 64 MB)
- progress shows the step and MB downloaded

### Fixed

- the download looked stuck on Metropolitan – matching speed zones and signs to each region compared every zone with every road (about 4 billion checks for Metro); now grouped by road, so it takes moments
- the download no longer clears the phone's offline data first – a failed download keeps the old data; old regions are removed only after a download finishes
- the service worker gave back an old cached copy of each data file and downloaded it again in the background (twice the data, and the first Update Data after a refresh got old data); data files now come straight from the network, and app updates no longer download the 11.6 MB speed zone file

---

## [1.55.2] - 2026-12-18

### Fixed

- the app refused Main Roads road IDs other than state-road style (e.g. H005) – local roads like 3060001 or 311Z003, paths and proposed roads, 68,718 of 69,496 roads – so work zone lookups and speed zones failed on them. Every Main Roads ID format is now accepted; anything else is still refused
- when the server turns a speed zone request down, or has an error, the Speed Zone Layout says so instead of 'no signal'

---

## [1.55.1] - 2026-12-18

### Fixed

- Main Roads default speed zones ('50 in built-up areas or 110 outside') were read as 50 km/h – about 120,000 km of mostly rural local roads. They are now worked out from the signed zones either side (110 when there are none) and marked 'default zone – check signs' in the work zone summary, report and Speed Zone Layout. The app's offline copy is corrected at the next Main Roads data refresh

---

## [1.55.0] - 2026-12-18

### Added

- GitHub → Actions → 'Refresh Main Roads data' downloads the latest Main Roads data, checks it against the current copy and opens a pull request; after merging, phones get it from Offline Data → Update Data

### Fixed

- removed the Admin 'Sync All' button, which never worked (the server rejected its request and the phone didn't save the data); the section now explains how data is refreshed
- road downloads ask Main Roads for GPS coordinates and stop on a Main Roads error instead of saving part of the data

---

## [1.54.3] - 2026-12-17

### Changed

- marine-only BOM warnings (Marine Wind, Coastal Waters, Ocean Wind, Hazardous Surf) are left out of the Weather section, home-screen banner and work zone report, with a line saying how many were not shown; tsunami warnings are always kept

---

## [1.54.2] - 2026-12-17

### Fixed

- BOM weather warnings now come from BOM's WA warnings feed IDZ00060 – the old /wa/warnings/rss.xml address has returned a web page since BOM's new website, so warnings were never shown

---

## [1.54.1] - 2026-12-17

### Fixed

- work zone report's weather warnings used an old BOM feed that refuses the app's server, so warnings could be missed – now uses BOM's WA warnings RSS feed like the Weather section
- when BOM can't be checked (refused, or a web page instead of the feed), the report and Weather section say 'Couldn't check BOM weather warnings' instead of showing no warnings; the report now also says when there are no warnings
- Connection status tests the same BOM feed and shows BOM's error code when it fails

---

## [1.54.0] - 2026-12-16

### Added

- Settings → About → Connection status: phone online and Wi-Fi/mobile data, app server, Main Roads map server (roads & SLKs, intersections, speed zones), Main Roads' online copy, weather, BOM warnings, Claude, and what is saved on the phone – green/amber/red with response times and what the app uses instead when Main Roads is down

---

## [1.53.0] - 2026-12-13

### Added

- note under the Speed Zone Layout saying where the speeds came from, or why there are none (no zones for the road, or no signal)

### Fixed

- Speed Zone Layout showed '?110' and 'No MRWA speed zones loaded' on phones without downloaded offline data – the phone now fetches that road's speed zones (Main Roads, or the app's copy while Main Roads is down) and saves them for offline use

---

## [1.52.0] - 2026-12-12

### Added

- report sections Sign Spacing, Pre-start Plan (choices, worksite speed, drawings, checks, be prepared for, load-out, AI suggestion if run for those choices) and Intersections (between the TCs and in the corridor, 'None found' when empty) – built from the same code as the screen

### Changed

- Settings → Export Report opens the same report; Share / Copy shares the report as a file where the phone allows it (e.g. into the Claude app)

### Fixed

- the work zone report left out Sign Spacing, the Pre-start plan and the AI TGS suggestion, ignored the choices made on the Pre-start card, used the count being viewed instead of the on-site count in use, and dropped intersections when there was no signage data

---

## [1.51.0] - 2026-12-12

### Added

- 'Heavy vehicles here are mostly' choice (trucks, RAV, road trains, triples 53.5 m, quads 60 m) in the Traffic section and Pre-start plan, remembered per road and used for hold times, the report and the AI TGS suggestion
- Great Northern Hwy (H006) SLK 30-256, Muchea to Wubin: defaults to triples and warns about the 53.5 m triple road train trial until 31 Dec 2026, with clearance time and turning room warnings

### Fixed

- queue length and maximum hold time used 6 m per car and 20 m per truck; they now use MRWA CoP Table 11 lengths plus the 3 m gap (car 8.5 m, truck 22 m), so queues grow about 25-40% faster than the app showed

---

## [1.50.1] - 2026-12-12

### Fixed

- with more than 10% heavy vehicles the app cut the traffic volume by 20% (e.g. 39 → 31 vph), which made roads look quieter and allowed longer shuttle sections. CoP 6.11 lowers the allowable LANE volumes by 20% instead – lane capacity now compares traffic ÷ 0.8 with the normal limits, and the shuttle flow maximum (Table 15) uses the actual volume

---

## [1.50.0] - 2026-12-12

### Added

- 🤖 Suggest TGS with AI on the Pre-start plan – sends the site facts and crew choices with the whole TMP Rev 7 drawing register and its selection checklist (Appendix F) to Claude, using the phone's key and the model chosen in AI Q&A; shows the best drawing, alternatives and drawings also needed (e.g. end of queue guidance, side road insets) with reasons, cautions and the cost; drawing numbers not in the register, or not for a BWTM crew, are left out

---

## [1.49.0] - 2026-12-12

### Added

- Sign Spacing section in the work zone results – minimum distances for the posted speed on each approach (advance warning signs, temporary speed limit signs with buffers, REDUCE SPEED, PREPARE TO STOP at the control point and before the end of the queue), each linked to its MRWA Code of Practice (March 2026) or AGTTM table
- Ask about this site – opens the AI Q&A with the road, SLKs, lanes and speeds filled in and sent with the question, with suggested questions

---

## [1.48.0] - 2026-12-12

### Added

- Pre-start plan card on the work zone screen – pick where the crew works, normal or overtaking lane and TC spacing; shows worksite speed, possible TMP Rev 7 drawings for a BWTM crew (static, day, PTCDs), TC spacing and hold time checks against the traffic count, what to be prepared for, the RF-046/047 sign load-out for both approaches, and Google Maps links
- Intersection crash history (Main Roads' online layer) on screen and in the report; the pre-start plan flags casualty crashes near the site and where the road becomes or stops being a dual carriageway

---

## [1.47.0] - 2026-12-12

### Added

- the traffic count used is the site closest to the work zone – each count site is placed at the cross road in its description (e.g. East of Berry Brow Rd) using Main Roads' intersections layer; screen and report show where it was taken, how far away and which direction, with a warning if it is more than 5 km away, 3+ years old or can't be placed

### Fixed

- RF-046/047 sign frames on the TGS screen and in the frame rules now match the TMP Rev 7 drawings (80 | ROAD WORK AHEAD; 60 | ROAD WORK AHEAD | DRIVE SLOWLY on RF-046; lowest speed frame WORKERS symbolic | REDUCE SPEED; PREPARE TO STOP | symbolic control device | DO NOT OVERTAKE) and the MMS code list is corrected

---

## [1.46.2] - 2026-12-12

### Fixed

- with Main Roads' server down, the work zone report used the first traffic count on the road (H005 at Northam showed 16,629 vehicles/day from a Perth site west of Kalamunda Rd) – it now uses a count site in the same shire (H005 SLK 100: Northam, ~6,800/day, 26% heavy) and says how it was matched
- offline traffic data looked up some highways under the wrong road id (e.g. Great Northern Hwy as H001)
- an intersection listed only under the work zone's own road name now shows Main Roads' description instead of the road's own name

---

## [1.46.1] - 2026-12-12

### Fixed

- the Road ID list was empty while Main Roads' map server is down – the region's State roads now come from the app's own road data (names, and SLK range within the region)
- road and region lists wait up to 15 s (was 5 s) so the app's backup sources can answer

---

## [1.46.0] - 2026-12-12

### Added

- work zone intersections (TC zone and signage corridor) and nearby intersections now fall back to Main Roads' online intersections layer when their map server is down – cross road name, State/Local road type, SLK worked out from the road line, and crash history

### Fixed

- intersection lookups no longer wait without a time limit on Main Roads' map server

---

## [1.45.1] - 2026-12-12

### Fixed

- the library's MRWA Code of Practice was labelled May 2025 but the file is the March 2026 edition (checked against the copy from Main Roads) – now labelled March 2026; the Jan 2026 proposed updates are marked superseded

---

## [1.45.0] - 2026-12-12

### Added

- Wheatbelt non-complex TMP Rev 7 (July 2026 – July 2027) replaces Rev 6 – 394 pages, 249 TGS drawings incl. new IN (inspection) and IS (insets) series, in the Expanded Library, Document Library and AI Q&A
- scripts/build-tmp.py rebuilds the TMP library files from a new revision and reports what changed
- PDF viewer loads one page at a time for documents split into single-page files (the TMP)

### Fixed

- AI Q&A treated the regional TMP as one project's plan; TGS drawing pages now carry their drawing number and title for search
- TGS sign spacing table (MMS frame layouts) showed wrong D values – now AGTTM Part 3 Table 2.2 as printed on the TMP drawings

---

## [1.44.5] - 2026-12-11

### Changed

- once Main Roads' server fails, the app stops waiting on it for 3 minutes, so reports aren't held up by repeated 5-second time-outs
- nearby intersections and traffic counts give up after 6 seconds instead of hanging (intersections have no backup source; traffic counts already use the app's own data)

### Fixed

- GPS "Get My Location" road lookup now falls back to Main Roads' ArcGIS Online copy of the road network (region and shire filled in from the app's road data)
- work zone speed limits fall back to the app's speed zone data instead of showing Unknown

---

## [1.44.4] - 2026-12-11

### Fixed

- Saved Locations Map and AfterCare's GPS lookup failed ("Could not fetch coordinates") because Main Roads' own map server stalls. Road-network lookups now fall back to the copy Main Roads publishes on ArcGIS Online

---

## [1.44.3] - 2026-12-11

### Fixed

- Saved Locations Map showed "Could not fetch coordinates" for every location – the app's server ran in the USA and couldn't reach the Main Roads map service. It now runs in Sydney (Vercel region syd1), which also makes every server call quicker from WA

---

## [1.44.2] - 2026-12-11

### Changed

- the 60 km/h accuracy question accepts any standard that states it
- cleared all 57 code-checker warnings; the stricter React checks are errors again so new code is checked (deliberate cases are marked with a reason)
- in-app links use the Next.js router instead of full page reloads (Library page turns, Event Logger close, Start Drive)
- ESLint 9 → 10. TypeScript 7 held back – the Next.js lint rules don't support it yet
- AfterCare page split into smaller files (no change to how it works)

### Fixed

- CLAUDE.md said the Claude key is stored in Vercel – it isn't; each phone sends its own

---

## [1.44.1] - 2026-12-11

### Fixed

- the Q&A accuracy check failed with "No Claude API key" – the app has no key of its own (each phone sends its user's key), so the check now sends the key from the GitHub secret CLAUDE_API_KEY

---

## [1.44.0] - 2026-12-11

### Added

- 9 questions with known answers from the standards and alerts (src/lib/qa-accuracy-cases.json), each checked against its source page
- unit test that the search finds the answer page for each question – runs free on every change
- full check that asks the real Claude and checks the answers (GitHub → Actions → "Q&A accuracy check", or node scripts/qa-accuracy.mjs) – about US$1 a run with Opus

---

## [1.43.3] - 2026-12-11

### Added

- test that the PDF viewer's worker file matches the installed pdf.js version

### Changed

- Next.js 16.1 → 16.5, React 19.0 → 19.3, react-pdf 10 → 11 (PDF viewer, with the matching pdf.js 6.5 worker), lucide-react icons 0.525 → 1.90, and in-range updates of the other packages
- test tools updated (Vitest 5, jsdom 31, jest-dom 8, Playwright 1.66, lint-staged 17)
- three stricter React checks from the new lint rules are warnings for now (57 places in existing pages)

### Removed

- 30 packages and 32 interface components the app never used (charts, calendar, drag-and-drop, forms, sidebar, next-auth and others)

---

## [1.43.2] - 2026-12-11

### Added

- `bun run bump` – sets the new version in every file and adds the CHANGELOG and history entries in one step (`scripts/bump-version.mjs`)

### Changed

- CLAUDE.md and scripts/README.md describe the new command

---

## [1.43.1] - 2026-12-11

### Fixed

- AI Q&A left out the MRWA safety alerts when searching everything, so "Have traffic controllers been hit by vehicles?" got no incidents. Questions about incidents now include up to 5 matching alerts; other questions include one or two only when an alert matches closely

---

## [1.43.0] - 2026-12-11

### Added

- **AI Q&A searches the MRWA Safety Alerts.** Ask about past incidents (what happened, why, what Main Roads said to do) and Claude answers from the 203 banner alerts, citing each alert by number. When searching everything, up to 5 matching alerts are included alongside the standards
- **MRWA Safety Alerts** option under Ask → More options, to search only the alerts
- Cited alerts open in the PDF viewer, from new answers and saved ones

### Changed

- `scripts/banner_alerts.py add` and `reparse` refresh the alert text the AI Q&A searches

---

## [1.42.1] - 2026-12-11

### Fixed

- MRWA alert EQSafe 56820 (concrete saw strikes worker in face) replaced with the corrected notice – incident time 11:30 AM, not 10:45 AM

---

## [1.42.0] - 2026-12-11

### Added

- **139 more MRWA banner alerts** in the Alerts library (now 201 incident alerts from March 2022 to September 2026, plus 2 advice notices). Each one's Traffic Control relevance (Direct TC / Indirect and subcategory) was checked by reading it
- **2026 INC incident numbers** (e.g. INC-0279) shown where the EQSafe number used to be
- **Notices** filter for Blue/Purple general safety advice notices
- `scripts/banner_alerts.py` – `add` files new alert PDFs from `data/banner_alerts/inbox/`, `reparse` re-reads every alert, `review` lists alerts whose TC relevance needs checking
- `CLAUDE.md` (instructions Claude reads in every session) and `docs/SESSION_PROMPTS.md` (ready-made prompts)
- "MRWA Safety Alerts" sections in the User Manual and in-app manual
- `backup-stable-v1.41.3` branch – backup of the last stable release

### Changed

- All alert details re-read with a better parser: time, region, event type and consequence now filled for nearly every alert (were missing on most), no page footers or table rows mixed into the details, bullet lists split properly
- Red ↔ Grey alerts for the same incident linked (33 pairs), including incidents whose number changed from EQSafe to INC
- `.ai-context/` reference notes updated for the current setup

### Fixed

- Five alerts showed the date the notice was sent instead of the incident date
- SWMS builder rated hazards from Red alerts "Medium" instead of "High"

### Removed

- Old `data/banner_alerts/pdf/` copy, `upload/` raw alert files and `scripts/process_banner_alerts.py` (replaced)
- z.ai-era `SESSION_STARTER.md` and `CONTINUATION_PROMPT.md`; `REFACTORING_WORKORDER.md` moved to `docs/archive/` (all items done)
- Four broken one-off Word generator scripts (`update-direction`, `update-procedures`, `update-program-logic`, `update-sources`)

---

## [1.41.4] - 2026-12-11

### Removed (repository clean-up)

- z.ai sandbox leftovers: `.config` (storage settings incl. an access key ID), `.env` (local database path), `.accesslog`, `.stats`, `Caddyfile`, `mini-services/`, broken `roadfinder` submodule link
- 25 unused top-level data dumps (`dataset_*.json`, `google_roads_*.json`, `osm_*.json`, `mrwa_*.json`, etc.) – not used by the app or scripts
- ~200 MB of duplicate PDFs: library PDFs copied into `download/` and the root, and 64 loose banner-alert PDFs in `data/` already filed under `data/banner_alerts/` and `public/library/alerts-data/`
- Unused database setup (Prisma schema, `src/lib/db.ts`, `db:*` scripts) and unused packages `@prisma/client`, `prisma`, `z-ai-web-dev-sdk`; `examples/websocket` (needed a package that was never installed)

### Fixed

- Scripts no longer use z.ai's `/home/z/my-project` path – they work from the project folder
- Type check is now clean (the unused `db.ts` was the only error)

---

## [1.41.3] - 2026-12-11

### Fixed

- **Offline straight after a first visit** – the page's script and style files load before the service worker takes control, so they weren't stored for offline use; reopening the app with no signal soon after first installing it gave an unstyled page that didn't work. The app now sends those files to the service worker as soon as it is ready
- **Browser (E2E) tests** – 24 tests failed in CI:
  - Tests that pick a road or run a work zone lookup depended on the live Main Roads WA service; they now use fixed test data (`e2e/fixtures/mrwa-mocks.ts`)
  - Mocked API answers were bypassed by the service worker; mocks now also catch requests made through it
  - The offline "saved locations" tests failed because of the first-visit caching gap above

### Changed

- CI: E2E tests run on Ubuntu 24.04 (Playwright doesn't support the newer runner yet); ESLint skips `public/`

---

## [1.41.2] - 2026-12-11

### Fixed

- **Hard-to-read dark titles on dark cards** – e.g. Expanded Library (Traffic Management Plans, AGTTM Parts, Codes of Practice) and the Traffic Management Plans region list (Wheatbelt, Metropolitan…). Cards now default to light text; Expanded Library descriptions and "View →" are also brighter

---

## [1.41.1] - 2026-12-11

### Changed

- **PDF pages open fitted to the screen width** (about 63–70% on a phone) instead of 100%, which cut off the edges. Reset, double-tap, turning the page and rotating the phone go back to the fitted size; + / − and pinch still zoom

### Fixed

- The bottom menu bar covered the viewer's ← Prev / page / Next → bar on phones; the menu is now hidden in the PDF page viewer (use the ← at the top to go back)

---

## [1.41.0] - 2026-12-11

### Added

- **Source links in saved answers** – the Saved tab lists each cited document page as a link that opens the PDF at that page
  - Works for answers saved earlier too (their source list is read from the saved text)
  - A link is shown only if the document's PDF is in the library; otherwise the source is shown greyed out with "(not in library)"
  - Copying a saved answer still includes the source list

---

## [1.40.1] - 2026-12-10

### Fixed

- **"Failed to load PDF: Setting up fake worker failed"** in the PDF page viewer (`/library/viewer/[docId]/[pageNum]`), e.g. when tapping a source under an AI answer. The viewer loaded its PDF.js worker from unpkg.com, which the app's security policy blocks; it now uses the copy shipped with the app (`/pdfjs/pdf.worker.min.mjs`), so pages also open without signal

---

## [1.40.0] - 2026-12-10

### Added

- **Australian dollars** – Claude costs and the credit estimate can be shown in A$ (now the default) or US$, chosen in the Claude settings
  - Claude's prices are in US$, so amounts are converted at an exchange rate you can edit (starts at 1 US$ = 1.43 A$)
  - The credit balance is typed in the chosen currency

---

## [1.39.0] - 2026-12-10

### Added

- **Claude credit estimate** – type the balance from platform.claude.com → Settings → Billing into Claude settings (Settings page, Settings drawer or More options on the Ask screen) and the app subtracts the estimated cost of each question
  - Bar showing about how much is left in US$ and as a percentage (green, amber at 40% or less, red at 15% or less)
  - "about N% credit left" under each answer
  - Warning at the top of the Ask screen at 15% or less
  - "Update balance" after topping up; resetting the usage totals keeps the estimate
  - Counts only questions asked on this phone

---

## [1.38.0] - 2026-12-10

### Added

- **Claude cost tracking** on the Ask screen
  - Under each answer: tokens used and estimated cost in US dollars (includes the search-term step), plus today's total
  - Under More options: today / this month / all-time totals for this phone, with a reset button
  - Costs are estimates from Claude's token counts and list prices (`CLAUDE_PRICES_USD` in `src/lib/claude.ts`); the exact balance remains on platform.claude.com → Settings → Billing

---

## [1.37.2] - 2026-12-10

### Fixed

- **"Cannot convert argument to a ByteString" error** when asking a question. A copied API key contained an emoji/stray character, which can't be sent in the request header. Keys are now cleaned (only letters, numbers, `-` and `_` kept) on the phone and on the server, and a key that doesn't start with `sk-ant-` shows a clear message saying whether the phone key or the Vercel key needs re-copying

---

## [1.37.1] - 2026-12-10

### Changed

- **Simpler Ask screen** – the Q&A page (now titled "Ask the Documents") opens on **Ask** with a large question box and one **Get answer** button; the answer appears directly below with its sources and Save / Copy / New buttons
- If Claude isn't set up, the key box appears in place of the button
- "Search only certain documents", Claude settings and "Make a prompt for another AI app" moved under **More options**
- Saved answers tab renamed **Saved** and moved second

---

## [1.37.0] - 2026-12-10

### Changed

- **AI Q&A Assistant now uses Claude** (Anthropic) instead of z.ai
  - Answers come from the library documents themselves: the question is matched against every page of the library PDFs and the best pages (about 16) are sent to Claude
  - Claude Haiku first suggests extra search terms (e.g. "taper", "TGS") so the right pages are found
  - Answers cite their pages as [S1], [S2]… and the app lists each cited document and page with a link that opens the page in the viewer
  - Claude is told to answer only from the pages, quote figures exactly, put MRWA requirements first, and flag drafts, superseded documents, VicRoads documents and project TMPs
  - Choice of model in Settings: Opus 5.5 (default, most accurate), Sonnet 5.5, Haiku 5.5
  - API key can be set once on the server (`ANTHROPIC_API_KEY` in Vercel) or saved on each phone
  - Ticking documents in the Ask tab limits the search to those documents
- Document summary and diagram analysis routes now also use Claude (`z-ai-web-dev-sdk` no longer used)
- One shared Claude settings box on the Settings page, Settings drawer and Q&A page

### Added

- `scripts/build-library-text.py` – extracts page-by-page text from the library PDFs into `data/library-text/` (re-run when library documents change)
- `src/lib/library-search.ts` (page search), `src/lib/claude.ts` (Claude API), `src/lib/ai-settings.ts`, `src/components/ClaudeAiSettings.tsx`
- `ANTHROPIC_API_KEY` and `CLAUDE_MODEL` in `.env.example`

### Notes

- Old z.ai keys saved on phones are ignored; a Claude key is needed
- MRWA Spec 202 is an image-only PDF, so its text cannot be searched

---

## [1.36.0] - 2026-12-10

### Added

- **Mark SLK tool** (`/mark-slk`) — record several SLKs on site and send them to others
  - **Mark SLK here** takes a GPS fix and looks up the road and SLK (online MRWA lookup via `/api/gps`, falling back to downloaded offline road data)
  - **True Left / True Right** choice for each mark (True Left = increasing SLK, True Right = decreasing SLK); the last choice is remembered
  - Optional note per mark (e.g. "start of works") and an optional job/description heading
  - **Enter an SLK by hand** for points you are not standing at (road ID is kept for the next entry)
  - Edit or delete any mark, or clear the whole list
  - **Text**, **Email**, **Share…** and **Copy** buttons send a numbered list with the time of each mark, road, SLK, side, note and an optional Google Maps link (the date is added when marks span more than one day)
  - Marks are kept on the device in localStorage (`tc-slk-marks`)
- Mark SLK added to the bottom-bar **Tools** menu, the Settings drawer **TC Tools** section and the Settings page tools list

---

## [1.35.0] - 2026-04-22

### Added

- **WHS Codes of Practice — All 4 Documents Now Available**
  - Downloaded Construction Work Code of Practice (Safe Work Australia, 13 pages, 1.3 MB)
  - Downloaded General Guide to Workplace Traffic Management (Safe Work Australia, 30 pages, 794 KB)
  - Working Hours CoP and Working Hours Risk Tool already in library from previous session
  - All 4 WHS Codes of Practice now have local PDF files available for offline viewing
- **WHS Guidance Material — SWMS Guide Downloaded**
  - Downloaded Safe Work Method Statement Information Sheet (WorkSafe WA, 16 pages, 537 KB)
  - Updated Records Management Guide with file path and downloaded status

### Fixed

- **Construction Work COP PDF was invalid** — `construction-work-code.pdf` was actually an HTML error page (2.7 KB), not a real PDF. Replaced with valid 1.3 MB PDF from Wayback Machine archive.
- **Workplace Traffic Guide missing** — PDF did not exist in library. Downloaded and added.
- **SWMS Guide missing** — PDF did not exist in library. Downloaded and added.
- **Registry inconsistencies** — Multiple WHS documents marked `downloaded: false` despite having local files, or missing `file` paths entirely. All now corrected.

### Changed

- **Registry Updates** — All WHS documents in `registry.json` now have `file` paths and `downloaded: true`
- **Document Summaries** — Updated `whs-construction-cop.json`, `whs-workplace-traffic.json`, `whs-swms-guide.json` with richer content including sections, key requirements, and target audiences
- **Summaries Index** — Updated `index.json` with processed timestamps for newly enhanced documents

---

## [1.34.1] - 2026-04-19

### Changed

- **Phase 3 Refactoring — Large File Breakdown**
  - Reduced page.tsx from 7,460 lines to ~4,285 lines (43% reduction)
  - Extracted TrafficCountDetailModal component (206 lines) — Modal for displaying traffic count details with "Use This Count" functionality
  - Extracted DebugInfoPopup component (57 lines) — Popup for displaying debug information
  - Enhanced useSetDistance hook — Added GPS road lookup functionality, integrated into page.tsx
  - Enhanced useOfflineData hook — Added full download/clear/sync logic, integrated into page.tsx
  - All extracted components maintain existing functionality while improving code organization

### Fixed

- **TypeScript build error** — `mrwaStatus` prop type mismatch in SettingsDrawer component
  - SettingsDrawer expected `mrwaStatus?: { ... }` but hook provides `MrwaStatus | null`
  - Updated prop type to accept `null` in addition to object type: `mrwaStatus?: { ... } | null`
  - Build now passes TypeScript compilation

### Technical

- **Component Extraction Pattern**: Created focused, single-responsibility components
- **Hook Enhancement**: Moved complex logic from page.tsx into dedicated hooks
- **Improved Maintainability**: Easier to test, modify, and understand individual components

---

## [1.34.0] - 2026-04-18

### Added

- **Unlimited Saved Locations Storage** via IndexedDB
  - Migrated saved locations from localStorage to IndexedDB for unlimited storage
  - No practical size limit (hundreds of MB) vs localStorage's ~5MB limit
  - Automatic migration of existing localStorage data on first load
  - Added `savedLocations` object store to IndexedDB schema (DB_VERSION 7)
  - Created new module `src/lib/saved-locations-db.ts` with CRUD functions

---

## [1.33.1] - 2026-04-17

### Changed

- **Saved Locations Enhancements**
  - Day of Week in Saved Locations — Date now shows day (e.g., "Fri 18 Apr at 2:30 PM")

---

## [1.33.0] - 2026-04-17

### Added

- **Saved Locations Map & Road Name**
  - Road Name Display — Each saved location now shows the road name below road ID and SLK
  - Interactive Map View — New `/saved-locations/map` page
  - View all saved locations on an interactive OpenStreetMap
  - Fetches GPS coordinates for each location via API
  - Tap markers for location details and navigation links
  - "Open in Google Maps" button for route planning

---

## [1.32.6] - 2026-04-16

### Added

- **Saved Locations Sorting**
  - 📅 Date — Sort by most recent first (default)
  - 🛣️ Road — Sort by road ID then SLK ascending
  - Sort preference persisted in localStorage

---

## [1.32.5] - 2026-04-16

### Changed

- **Smart Distance Display** — Shows km for distances ≥1km, metres for <1km
- **AfterCare Cancel Button** — Fixed grey text on white background (now dark grey with white text)

---

## [1.32.4] - 2026-04-16

### Fixed

- **Destination SLK Preservation** — Fixed destination overwrite bug
  - Marking signage as retrieved no longer overwrites your destination SLK
  - Original destination preserved when returning from nearby-signs page

---

## [1.30.0] - 2026-04-14

### Added

- **First-Run Onboarding** — Guided setup for new users
  - Step-by-step introduction to key features
  - Offline data download prompt
  - Quick setup checklist in settings
- **Accessibility Enhancements**
  - ARIA labels on all interactive elements
  - Skip link for keyboard navigation
  - User-scalable viewport (zoom enabled)
  - Proper role attributes on landmark regions
- **Loading States** — Skeleton components for visual feedback
  - WorkZoneSkeleton, SpeedZoneSkeleton, SignageSkeleton
  - HomePageSkeleton, DrivePageSkeleton
- **Form Validation** — Mobile-friendly validation feedback
  - Inline error messages with icons
  - Real-time validation on blur
  - SLK range validation
- **Navigation Consistency** — Unified header component
  - MobileNav component with back/home buttons
  - Consistent emergency button placement
  - Offline status indicators

---

## [1.29.0] - 2026-04-13

### Changed

- **Security: User-configurable Cloud Sync** — Removed hardcoded Google Sheets URL
  - Each user now configures their own private Google Sheet
  - Cloud sync disabled by default until user sets up their own URL
  - Prevents data from being sent to shared/public sheets
- **Traffic Event Logger Enhancements**
  - Added step-by-step setup guide dialog with copyable script
  - Added Cloud Sync Settings UI in More menu
  - Status indicators show sync state (No Sync / Sync ON / Sync OFF)
- **Contact Directory** — Track people, titles, vehicles, contact info with job tagging
- **Cycle Timer** — Renamed "Truck" to "Timer", added description field

---

## [1.28.5] - 2026-04-12

### Changed

- **Q&A Page Restructure**
  - Tab-based Q&A layout — Answers tab first, Ask tab second for better UX
  - Generate Prompt button — create prompts for external AI assistants (ChatGPT, Claude, etc.)
  - Direct AI Chat mode — configure API key for in-app AI responses
  - Improved tab styling — better contrast and visibility for active/inactive states
  - Clear prompt button — quickly clear generated prompts
  - API key configuration — save and test z.ai API key for direct AI chat

---

## [1.28.0] - 2026-04-11

### Added

- **Q&A Enhancements**
  - Q&A history management — save, favorite, search, and filter Q&A entries
  - Export/Import Q&A — backup and restore Q&A history as JSON
  - Document selection — choose specific documents to search or search all
  - Category badges — organize Q&A entries by category
  - Expandable answers — toggle full answer view with show more/less

---

## [1.27.0] - 2026-04-06

### Added

- **PDF Viewer Modal with Landscape/Portrait Support**
  - Full-screen modal for viewing PDFs from AI Summary cards (Key Requirements, Compliance Notes, Complete Sections)
  - Automatic orientation detection with different layouts for portrait vs landscape
  - Portrait: 100vh height with footer navigation (Prev, Page, Next)
  - Landscape: 95vh height with navigation controls in header center (no footer)
  - PDF.js-based rendering via react-pdf library (same engine as Firefox/Chrome PDF viewers)

### Changed

- **Modal Positioning Fix**
  - Used inline styles to override Radix Dialog's default centering transform
  - Override CSS custom properties (`--tw-translate-x`, `--tw-translate-y`) to neutralize Tailwind translate classes
  - Modal now positioned at `top: 0, left: 0` for full-screen display

- **Landscape Header Layout**
  - Navigation controls (Prev, Page Input, Next) moved to center of header
  - Added 2-space margin between Prev and page number, and between page count and Next
  - Footer hidden in landscape mode to maximize viewing area

---

## [1.26.0] - 2026-04-06

### Added

- **PDF Viewer with Page Offset System**
  - New `/library/viewer/[docId]/[pageNum]` route for direct PDF rendering
  - `pageOffset` field in summary files for documents where physical page ≠ document page
  - Example: MRWA COP 2025 has cover page, so "Introduction p.16" is on physical page 17
  - Offset applied automatically when navigating from TOC links
- **Smart Document Routing**
  - TMP documents → TMP viewer (`/library/[docId]/[pageNum]`)
  - PDF documents → PDF viewer (`/library/viewer/[docId]/[pageNum]`)
  - Routing based on document type detection in registry
- **PDF Viewer Enhancements**
  - Multiple CDN fallbacks for PDF.js worker (unpkg, jsdelivr, cdnjs)
  - "Open PDF in new tab" button (📄) for fallback when inline viewer has issues
  - CORS detection with warning for external PDF URLs
  - Page-level loading indicator while rendering

### Fixed

- **Zoom Scope Bug** — zoom now applies only to PDF page, not the whole screen
  - Root cause: zoom transform was on outer container instead of page wrapper
  - Fixed by restructuring zoom container hierarchy
- **Back Button Navigation** — returns to library page instead of TMP viewer
  - Root cause: back link was `/library/${docId}` which routed to TMP viewer
  - Fixed by changing to `/library` which shows the full library page
- **Document Type Routing** — all documents now route to correct viewer
  - Root cause: TOC links defaulted to TMP viewer for all documents
  - Fixed by checking document type and routing accordingly

### Changed

- **mrwa-cop-2025.summary.json** — added `pageOffset: 1` field
- **Summary files** — can now include optional `pageOffset` field for page number correction

---

## [1.25.0] - 2026-04-06

### Added

- **FuelWatch WA Integration** for fuel station data
  - Daily updated diesel prices from WA Government FuelWatch JSON API (`/api/sites?fuelType=DSL`)
  - Station name, brand, address, phone, site features (24hr, toilets, ATM, etc.)
  - Fuel price badge showing dollars per litre on amenities card
  - Server-side 30-minute cache for performance
  - New `/api/fuel-stations` endpoint with Overpass merge for complete coverage
- **WA Health SLIP Services** for hospital data (replacing Overpass for hospitals)
  - Accurate Emergency Department status (from official government data)
  - Hospital type badges: Public, Private, Nursing Post
  - Bed counts, suburb, address, phone number
  - Nursing posts included for remote/regional work zones
  - Connected existing `/api/nearest-hospital` endpoint to main amenities section
- **Three-Source Amenity Architecture** with smart fallback chain
  - Hospital: WA Health SLIP → Overpass fallback
  - Fuel: FuelWatch WA + Overpass merge (deduplication within 200m)
  - Toilet: Overpass API (no better alternative; replaced by ArcGIS in v1.9.9)
  - Source tracking per amenity type displayed in UI
- **Hospital Display Enhancements**
  - ED badge (red), Public badge (blue), Private badge (gray), Nursing Post badge (amber)
  - Address line, phone number, bed count shown beneath hospital name
- **Fuel Station Display Enhancements**
  - Diesel price badge (green) with "Diesel" label
  - "No price today" badge (gray) for Overpass-only stations
  - Site features line: e.g. "Open 24 hours · Toilets · ATM · EFTPOS"
  - Address and phone shown beneath station name
- **Pace Rate Indicator** on SLK tracking drive page
  - Shows time delta vs posted speed for 1km, 10km, 100km intervals
  - Colour coded: grey (under posted), green (at posted ±2 km/h), red (over posted)
  - Hidden when speed <60 km/h or no speed limit
  - Displayed under GPS confidence accuracy line in both landscape and portrait
  - Replaced previous minutes-per-km and 10km travel time displays

### Changed

- **Amenities Section** now uses three separate API calls in parallel instead of single Overpass call
- **Text Report** includes diesel price, hospital type, bed count, address, phone, site features
- **HTML Report** includes hospital type badge, fuel price badge, site features
- **AmenitiesSection component** updated with extended Place interface
- **Fuel type default** changed from U91 (unleaded) to DL (diesel) for work zone use case

### Fixed

- **Missing nearby fuel stations**: FuelWatch only returns stations that submitted prices today. Nearby stations without price submissions were invisible. Fixed by merging Overpass fuel station data to fill gaps.
- **TypeScript inference error**: `const sources = []` inferred as `never[]`, causing Vercel build failure. Fixed with explicit `string[]` type annotation.
- **FuelWatch RSS diesel bug**: RSS feed silently ignored diesel product code and returned ULP prices. Switched to FuelWatch JSON API which properly supports diesel.
- **Fuel price display bug**: 3 UI locations showed raw cents as dollars (e.g., $299.2/L instead of $2.99/L). Fixed price formatting in page.tsx (email HTML + UI badge) and AmenitiesSection.tsx.

---

## [1.9.9] - 2026-03-30

### Added

- **User Traffic Count Override** on Work Zone Info page
  - Blue "Using live count data" banner with revert button when override is active
  - Swaps live count VPH and heavy% into all downstream calculations (shuttle flow, lane capacity, max hold time, queue growth, sign distances)
  - MRWA data remains visible as reference below the override banner
  - Override clears on page reset or new work zone search
- **Traffic Count Detail Modal**
  - Tappable user traffic count rows in work zone info page open a detail modal
  - Full breakdown: date, time, duration, direction mode, per-direction counts, queue length, notes
  - "📊 Use This Count" button to transfer live count data into work zone calculations
  - Modal accessible from three locations: STATE 2 primary count, STATE 2 other counts, STATE 1 supplementary counts
- **Saved Locations Auto-Load**
  - Recalling a saved location now auto-triggers `getWorkZoneInfo()` search
  - Eliminates extra step of manually clicking "Get Work Zone Info" after recall
- **Speed Zone Layout Graphic in HTML Report**
  - Colored CSS bar matching SpeedZoneLayout component color scheme
  - Sign position marker dots (TC=orange, PTS=red, RWA=yellow, SR=white/red)
  - Intersection vertical lines with distinct colors per road
  - SLK scale labels and work zone boundary indicators
  - TC Signage Position table (TC, PTS, Box PTS, SR/RNST, RWA) with zone-speed-aware RWA formatting
  - Zone segment detail table with speed color swatches, source tags, and work zone highlighting
  - Conditional Box PTS row only shown for high-speed roads (≥80 km/h approach and exit)
  - Warning for inferred/gap zones when speed zone data is missing
- **Live Count Data Section in Reports**
  - Text report: Date, time, duration, direction, vehicle counts, heavy%, per-direction breakdown
  - HTML report: Same data with visual formatting (blue info box)
- **Traffic Calculations Section in Reports**
  - Effective VPH (both/one dir), heavy vehicle %, reduction factor
  - Shuttle flow max length with risk assessment warning
  - Lane capacity recommendation
  - Maximum hold time, recommended stop, queue growth rate
  - Queue at recommended stop with prepare-to-stop distance comparison
- **National Public Toilet Map Integration** via ArcGIS Feature Service (replacing Overpass-only toilet search)
  - Australian Government toilet data from NSW Government open data portal
  - 2,714+ public toilets across Western Australia (vs 0–5 from Overpass in rural areas)
  - Shared utility `src/lib/toilet-map.ts` fetches all WA toilets with 6-hour in-memory cache
  - Rich metadata: opening hours, wheelchair access, baby change, showers, parking, drinking water, facility type
  - Direct toiletmap.gov.au links for each facility
- **Toilet source tracking** in `PlacesData` interface (`toiletSource` field)

### Changed

- **Toilet search** now uses ArcGIS Feature Service as primary source, Overpass API retained as fallback only
- **Amenity architecture** updated from 3-source to 3-source with improved toilet coverage
- **v1.9.8 changelog** toilet entry updated: "Overpass API (no better alternative)" → ArcGIS primary
- **Report modal Close button** changed from outline variant (white bg, invisible text) to dark bg (gray-800) with white text
- **HTML report footer** version now correctly resolves from `APP_VERSION` constant
- **Text report footer** version now uses template literal for proper interpolation

### Fixed

- **Site Distance (TC to TC) input overwriting to 50** — `onChange` was clamping to min 50 on every keystroke. `Number("")` returned 0 → clamped to 50. Fixed by deferring clamp to `onBlur`, with safety clamp in `startCounting()`.
- **Recommended Stop colour too light in reports** — changed from `#e5e7eb` (light grey, invisible on print) to `#111827` (dark)
- **Report footer showing literal `v{APP_VERSION}`** — HTML report was using escaped template literal. Fixed with proper variable reference.
- **Report modal Close button invisible** — outline variant used `bg-background` (white) with default text color. Changed to explicit dark styling.

### Removed

- Overpass API as primary toilet data source (retained as fallback only)
- Speed zone layout ASCII art from text report (user requested removal; remains in HTML report only)

---

## [1.9.7] - 2026-03-29

### Added

- **Maximum Hold Time Calculator** on Work Zone Info page
  - Displays Max Hold (min), Recommended Stop (min), Queue Growth (m/min), Queue at recommended stop (m)
  - Uses weekday peak VPH and heavy vehicle percentage when available
  - Shows TC zone length and clearance time from work zone geometry
  - Warning when queue at recommended stop exceeds Prepare to Stop distance (100m)
- **Shuttle Flow Reference Table** now shows Source column (AGTTM vs MRWA COP)

### Fixed

- **Shuttle Flow Risk Assessment** corrected to match AGTTM Part 2 Table 3.5 and MRWA COP Table 15
  - VPH 251–300 no longer incorrectly flagged for risk assessment (matches AGTTM exactly)
  - Risk assessment wording corrected: "to the satisfaction of the relevant road authority" per MRWA COP Section 6.8.7
  - Fabricated asterisks removed (neither source document uses them)
- **Clearance Time Unit Conversion** corrected (metres per second, not per minute)

### Changed

- **Heavy Vehicle Count Button** colour changed from red to blue for better visual distinction
- **Offline Data Section** in settings shows compact single-line display with Manage button when data already downloaded

---

## [1.9.6] - 2026-03-28

### Added

- **Traffic Counter: Auto-Fetch GPS Location**
  - Automatically fetches GPS location when "Start Counting" is pressed if no location is set
  - Shows loading state ("📍 Getting GPS...") while fetching
  - Gracefully continues without location if GPS fails (non-blocking)

- **Traffic Counter: Custom Duration Button**
  - Shows highlighted button with custom value (e.g., "160m ✓") when custom duration is set
  - Clear visual feedback that custom duration was accepted
  - Clicking preset buttons clears custom mode
  - Clicking custom button returns to default selection

### Fixed

- **Version Synchronization**: All version numbers now consistent across codebase
  - package.json: 1.9.1 → 1.9.5 → 1.9.6
  - SettingsDrawer.tsx: RC 1.9.5 → RC 1.9.6
  - traffic-counter/page.tsx: RC 1.9.1 → RC 1.9.6
  - qa/page.tsx: RC 1.9.1 → RC 1.9.6
  - aftercare/page.tsx: RC 1.9.1 → RC 1.9.6

- **Traffic Counter: Duration Button Text Visibility**
  - Changed duration button text to white for better readability
  - Applied to preset buttons (3m, 5m, 15m) and custom duration controls

- **Traffic Counter: Custom Duration Limit**
  - Increased max custom duration from 60 to 480 minutes (8 hours)
  - Added validation with user feedback for values exceeding max

- **Traffic Counter: Actual Duration Recording**
  - Fixed history entry showing incorrect sampling time when timer stopped early
  - Now correctly captures actual elapsed time instead of planned duration

- **Lint Errors**: Resolved all 8 ESLint errors and warnings
  - Added eslint-disable comments for Leaflet SSR require() pattern
  - Added eslint-disable comments for setState in useEffect (valid patterns)
  - Removed unused eslint-disable directive

### Documentation

- **CHANGELOG.md**: Added missing versions 1.9.2-1.9.5
- **worklog.md**: Updated with all session details

---

## [1.9.5] - 2026-03-28

### Added

- **Testing Framework**: Vitest with React Testing Library
  - 45 tests for utilities and components
  - Test coverage reporting
- **CI/CD Pipeline**: GitHub Actions workflow
  - Automated lint, build, test, typecheck on every push
  - Coverage artifact upload
- **Git Hooks**: Husky + lint-staged
  - Pre-commit linting and formatting
- **Dependabot**: Weekly dependency update checks
- **EditorConfig**: Consistent editor settings across IDEs
- **PR Template**: Checklist for pull requests
- **Documentation**: CONTRIBUTING.md version policy, RELEASE_CHECKLIST.md

### Changed

- README.md: Added CI badge
- package.json: Added test scripts and dev dependencies
- tsconfig.json: Added vitest.config.ts to includes

### Best Practice Score

- Improved from 95 to 100

---

## [1.9.4] - 2026-03-28

### Changed

- **Component Extraction**: Major code organization refactoring
  - Extracted WeatherSection component (208 lines)
  - Extracted TrafficSection component (216 lines) with shuttle flow logic
  - Extracted AmenitiesSection component (180 lines)
  - Extracted WorkZoneSummary component (251 lines)
  - Reduced page.tsx from 5150 to 4608 lines (542 lines saved)

---

## [1.9.3] - 2026-03-28

### Added

- **Prettier Config**: `.prettierrc` with project code style settings
- **CONTRIBUTING.md**: Development guidelines and version policy
- **README Badges**: Version, license, platform, tech stack badges

### Changed

- **SavedLocations Component**: Extracted from page.tsx (79 lines)
- Reduced page.tsx by 40 lines using component extraction pattern

---

## [1.9.2] - 2026-03-28

### Added

- **MIT LICENSE**: Open source license file
- **.env.example**: Documented environment variables template

### Fixed

- Version inconsistencies across files synchronized
- Added license field to package.json

---

## [1.9.1] - 2026-03-28

### Note

- This version was documented in changelog but code version was 1.9.5
- Version numbers synchronized in this release

---

## [1.9.0] - 2026-03

### Added

- **AI Q&A Assistant** (`/qa`)
  - Ask questions about traffic management, WHS, and road work documents
  - AI searches document abstracts and provides contextual answers
  - Cites which documents were used for each answer
- **Q&A History**
  - Save useful Q&A entries for future reference
  - Mark entries as favorites for quick access
  - Categorize entries with custom labels
  - Export/Import Q&A history as JSON backup

### Integration

- AI Q&A button in Library page header
- Link in Settings menu → Library section

---

## [1.8.0] - 2026-03-XX

### Added

- **Library Offline Status Indicators**
  - 📥 (green) = Cached in browser storage
  - 💾 (blue) = Downloaded to device
  - ⚠️ (red) = Cache was cleared
- **Download Tracking**: Tracks when user downloads a file
- **Cache Verification**: Detects when browser clears cache

---

## [1.7.28] - 2026-03-XX

### Fixed

- TMP Viewer mobile responsiveness
- Geometry verification for intersecting roads

---

## [1.7.26] - 2026-03-XX

### Added

- Wake Lock for screen always on during GPS tracking
- Saved Locations feature (up to 20 locations)

---

## [1.7.20] - 2026-03-XX

### Added

- Amenities data source toggle (ONLINE/OFFLINE)
- Expanded amenities dataset (35 hospitals, 92 fuel stations, 45 toilets)

---

## [1.7.0] - 2026-03-XX

### Fixed

- Northbound (decreasing SLK) speed display bug
- Speed zone boundary rule implementation

---

## [1.6.0] - 2026-03-XX

### Added

- AfterCare Map Page (`/aftercare/map`)
  - Full-screen OpenStreetMap with colored pins
  - Filter by status: All/Retrieval/Maintenance/Active

---

## [1.5.0] - 2026-03-XX

### Added

- Nearby Signs Page (`/drive/nearby-signs`)
- PWA Support (installable on mobile)
- Internet signal bar indicator

---

## [1.4.0] - 2026-03-XX

### Added

- AfterCare Signage Tracking module (`/aftercare`)
  - Track signage awaiting retrieval
  - Job-based organization
  - Retrieval scheduling

---

## [1.3.0] - 2026-03-XX

### Added

- Set Distance feature (SLK Meter)
- Lane names for roads with 3+ lanes

---

## [1.2.0] - 2026-03-XX

### Added

- LocalStorage-based speed zone overrides
- Export/Import override data

---

## [1.0.0] - 2026-03-XX

### Added

- Initial release candidate
- Work Zone Location Lookup
- GPS-based SLK tracking
- Offline data support
- Weather and traffic data integration
- Nearby amenities lookup

---

## Version History Summary

| Version | Date       | Key Changes                                                                                 |
| ------- | ---------- | ------------------------------------------------------------------------------------------- |
| 1.35.0  | 2026-04-22 | WHS library PDFs (Construction COP, Workplace Traffic, SWMS), registry updates, doc audit   |
| 1.34.1  | 2026-04-19 | Phase 3 refactoring (page.tsx 43% reduction), component extraction, mrwaStatus type fix     |
| 1.34.0  | 2026-04-18 | Unlimited saved locations via IndexedDB, migration from localStorage                        |
| 1.33.1  | 2026-04-17 | Saved locations day of week display                                                         |
| 1.33.0  | 2026-04-17 | Saved locations map view, road name display                                                 |
| 1.32.6  | 2026-04-16 | Saved locations sorting (date/road)                                                         |
| 1.32.5  | 2026-04-16 | Smart distance display, AfterCare cancel button fix                                         |
| 1.32.4  | 2026-04-16 | Destination SLK preservation fix                                                            |
| 1.30.0  | 2026-04-14 | Onboarding, accessibility, skeleton loading, form validation                                |
| 1.29.0  | 2026-04-13 | User-configurable cloud sync, contact directory, cycle timer rename                         |
| 1.28.5  | 2026-04-12 | Q&A page restructure, tab layout, direct AI chat mode                                       |
| 1.28.0  | 2026-04-11 | Q&A history, export/import, document selection                                              |
| 1.27.0  | 2026-04-06 | PDF viewer modal with landscape/portrait support, navigation in header for landscape        |
| 1.26.0  | 2026-04-06 | PDF viewer with page offset, smart document routing, zoom fix, back button fix              |
| 1.25.0  | 2026-04-06 | PDF viewer improvements, CDN fallbacks, open in new tab button                              |
| 1.21.0  | 2026-04-04 | AI Q&A direct chat mode, API key configuration, dual-mode Q&A                               |
| 1.20.0  | 2026-04-03 | Turbo mode for GPS tracking, 200ms refresh, 5-min auto-revert                               |
| 1.19.0  | 2026-03-31 | Phase 4: TypeScript strict mode, ESLint zero-warning baseline, 3 hooks bugs fixed           |
| 1.9.9   | 2026-03-30 | Traffic override, count detail modal, speed zone layout in report, toilet map, report fixes |
| 1.9.8   | 2026-03-29 | FuelWatch WA + WA Health SLIP amenities, fuel prices, hospital ED/badges                    |
| 1.9.7   | 2026-03-29 | Max Hold Time calc, shuttle flow fix, clearance time fix, UI improvements                   |
| 1.9.6   | 2026-03-28 | Traffic Counter: Auto-GPS, custom duration UI, duration fixes, lint fixes                   |
| 1.9.5   | 2026-03-28 | Testing, CI/CD, Best Practice 100                                                           |
| 1.9.4   | 2026-03-28 | Component extraction (Weather, Traffic, Amenities, WorkZone)                                |
| 1.9.3   | 2026-03-28 | Prettier, CONTRIBUTING, SavedLocations component                                            |
| 1.9.2   | 2026-03-28 | MIT License, .env.example                                                                   |
| 1.9.1   | 2026-03-28 | Version synchronization note                                                                |
| 1.9.0   | 2026-03    | AI Q&A Assistant                                                                            |
| 1.8.0   | 2026-03    | Library offline indicators                                                                  |
| 1.7.x   | 2026-03    | Wake lock, saved locations, amenities                                                       |
| 1.6.0   | 2026-03    | AfterCare map view                                                                          |
| 1.5.0   | 2026-03    | PWA, nearby signs                                                                           |
| 1.4.0   | 2026-03    | AfterCare module                                                                            |
| 1.3.0   | 2026-03    | Set distance, lane names                                                                    |
| 1.2.0   | 2026-03    | LocalStorage overrides                                                                      |
| 1.0.0   | 2026-03    | Initial release                                                                             |

---

**For detailed changes, see commit history on GitHub.**

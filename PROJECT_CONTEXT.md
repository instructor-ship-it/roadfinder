# TC Work Zone Locator - Project Context

> **Last Updated:** 2026-12-10
> **Current Version:** 1.59.0
> **GitHub:** https://github.com/instructor-ship-it/roadfinder.git
> **Branches:** main (default – Vercel deploys from main); master is older and no longer kept in sync
> **Project Directory:** repository root (clone of github.com/instructor-ship-it/roadfinder)

---

## ⚠️ IMPORTANT: Starting a New Chat Session

**Each new chat session starts with a FRESH file system.** Previous work is NOT automatically available.

### At the start of EVERY new session, tell the AI:

```
This is the TC Work Zone Locator project. The code is on GitHub.

Run these commands to get the latest code:
cd roadfinder
rm -rf * .* 2>/dev/null || true
git clone https://github.com/instructor-ship-it/roadfinder.git .
bun install

Then read PROJECT_CONTEXT.md to get up to speed.

Apply the domain expertise from this file, then tell me what you understand about the project and ask what we should focus on.
```

### ✅ This workflow was tested and confirmed working on 2026-02-28

### Why this is needed:

| What Persists         | What Doesn't              |
| --------------------- | ------------------------- |
| Code pushed to GitHub | Local file system changes |
| Git history           | Uncommitted work          |
| PROJECT_CONTEXT.md    | Session memory            |

**GitHub is the only true persistence.** Always push changes before ending a session.

---

## 🧠 Domain Expertise

**Apply this expertise when working on the TC Work Zone Locator project:**

You are an expert in Australian road systems, specifically Western Australian road terminology and practices. You understand:

1. Australian left-hand driving conventions
2. MRWA (Main Roads Western Australia) road classification and data
3. SLK (Straight Line Kilometre) referencing system
4. Speed zone management and signage
5. Traffic control and work zone management
6. Carriageway terminology (True Left = INCREASING SLK, True Right = DECREASING SLK)
7. Double-sided speed signs and how they apply to different directions of travel

---

## 📖 Key Terminology (Australian Road System)

### Carriageway & Direction

| Term                  | Definition                        | Also Known As     |
| --------------------- | --------------------------------- | ----------------- |
| **True Left**         | Traffic travelling INCREASING SLK | Left Carriageway  |
| **True Right**        | Traffic travelling DECREASING SLK | Right Carriageway |
| **Left Carriageway**  | Used by INCREASING SLK traffic    | True Left         |
| **Right Carriageway** | Used by DECREASING SLK traffic    | True Right        |

**Important:** When facing INCREASING SLK direction:

- Left side of road = Left Carriageway = True Left
- Right side of road = Right Carriageway = True Right

### SLK (Straight Line Kilometre)

- Road distance marker used in WA
- Increases in one direction along the road
- Used to locate signs, zones, work areas

### Speed Signs

| Type                        | Description                          | Zone Created             |
| --------------------------- | ------------------------------------ | ------------------------ |
| **Single + Not Replicated** | Repeater sign (informational)        | None                     |
| **Single + Replicated**     | One-sided, paired with opposite sign | 1 directional zone       |
| **Double + Replicated**     | Two-sided sign (most common)         | 2 zones if speeds differ |

### Double-Sided Sign Fields

- **front_speed**: Speed shown on the face pointing in `direction` field
- **back_speed**: Speed shown on opposite face (for opposite traffic)
- **direction**: Which way the front face points (True Left or True Right)

**Example:** Sign at SLK 64.81, direction="True Left", front_speed=80, back_speed=110:

- Left Carriageway (increasing SLK) sees 80 km/h ← front_speed
- Right Carriageway (decreasing SLK) sees 110 km/h ← back_speed

### Speed Sign Override Data Structure

```json
{
  "id": "M031-S001",
  "road_id": "M031",
  "road_name": "Northam Cranbrook Rd",
  "common_usage_name": "Great Southern Hwy",
  "slk": 64.81,
  "lat": -32.09942741,
  "lon": 116.90796019,
  "direction": "True Left",
  "sign_type": "Double",
  "replicated": true,
  "start_slk": 64.81,
  "end_slk": 65.98,
  "approach_speed": 110,
  "front_speed": 80,
  "back_speed": 110,
  "verified_by": "field_observation",
  "verified_date": "2026-03-02",
  "note": "110→80 zone boundary.",
  "source": "community_verified",
  "mrwa_slk": 64.8,
  "discrepancy_m": 10
}
```

---

## Architecture Decisions

### Data Storage

| Data Type                | Storage      | Why                                                   |
| ------------------------ | ------------ | ----------------------------------------------------- |
| Road geometry, MRWA data | IndexedDB    | Large datasets, offline access                        |
| Speed sign overrides     | localStorage | User-editable, works on Vercel (read-only filesystem) |
| AfterCare jobs & signs   | localStorage | User-editable, offline tracking of signage retrieval  |
| App preferences          | localStorage | Simple key-value                                      |

### File Downloads on Mobile

**Problem:** Programmatic file downloads (Blob URLs) create empty files on some mobile browsers due to security restrictions.

**Solution:** Display data in a textarea for copy/paste. Export shows content on screen with "Copy" button.

### Sign-to-Zone Conversion Logic

Located in `/src/lib/offline-db.ts` → `signsToSpeedZones()` function:

1. Double sign with different front/back speeds → Creates TWO zones
2. Double sign with same speeds → Creates ONE Single carriageway zone
3. Single replicated sign → Creates ONE directional zone

---

## User Preferences

- User works on mobile phone
- Cannot edit JSON files directly on mobile
- Prefers copy/paste for data export
- Works with Australian road terminology daily

---

## Overview

A mobile-first web application for Traffic Controllers (TC) in Western Australia to:

- Locate work zones by road ID and SLK (Straight Line Kilometre)
- Track real-time GPS position with EKF filtering
- Display speed limits with lookahead warnings
- Work offline with 69,000+ roads downloaded

## Target Users

Traffic Controllers working on WA roads who need to:

- Find work zone coordinates for setup
- Navigate to work zone start/end points
- Track their position in real-time while driving
- Know upcoming speed zone changes before passing signs
- Work in remote areas without internet

---

## Architecture

### Tech Stack

- **Framework:** Next.js 16 with App Router
- **Language:** TypeScript
- **Styling:** Tailwind CSS
- **UI Components:** shadcn/ui
- **Offline Storage:** IndexedDB (client-side)
- **Maps:** Google Maps Links (no API key required)

### Key Files

```
src/
├── app/
│   ├── page.tsx              # Main work zone lookup page
│   ├── drive/page.tsx        # SLK tracking page (GPS)
│   ├── calibrate/page.tsx    # GPS calibration tool
│   ├── overrides/page.tsx    # Speed sign override management
│   ├── aftercare/page.tsx    # AfterCare signage tracking
│   ├── traffic-counter/page.tsx  # Traffic counter tool
│   ├── qa/page.tsx           # AI Q&A assistant
│   ├── library/page.tsx      # Document library
│   ├── cycle-timer/page.tsx  # Cycle timer tool
│   ├── mark-slk/page.tsx     # Mark SLK – record and send SLKs
│   ├── contacts/page.tsx     # Contact directory
│   ├── event-logger/page.tsx # Standalone event logger
│   ├── settings/page.tsx     # Settings page
│   ├── manual/page.tsx       # User manual
│   ├── offline/page.tsx      # Offline fallback page
│   └── api/
│       ├── roads/route.ts         # Road data, SLK coordinates
│       ├── gps/route.ts           # GPS to SLK conversion
│       ├── weather/route.ts       # Weather data (Open-Meteo)
│       ├── warnings/route.ts      # BOM weather warnings RSS feed
│       ├── weather/warnings/route.ts # BOM warnings (detailed)
│       ├── traffic/route.ts       # Traffic volume data
│       ├── places/route.ts        # Nearby amenities (hospital, fuel, toilet)
│       ├── intersections/route.ts # Cross road detection
│       ├── nearest-intersections/route.ts # Nearest cross roads
│       ├── nearest-hospital/route.ts # Nearest hospital lookup
│       ├── police-stations/route.ts  # Police station data
│       ├── emergency-stations/route.ts # Emergency services data
│       ├── toilets/route.ts       # National Public Toilet Map data
│       ├── incidents/route.ts     # Road incident data
│       ├── admin-sync/route.ts    # MRWA direct sync
│       ├── overrides/route.ts     # Override storage (localStorage pass-through)
│       ├── speed-compare/route.ts # MRWA vs OSM speed limit comparison
│       ├── osm-speed/route.ts     # OpenStreetMap speed limit data
│       ├── speed-verify/route.ts  # Speed verification
│       ├── speedlimit/route.ts    # Speed limit lookup
│       ├── fuel-stations/route.ts # FuelWatch WA + Overpass fuel data
│       ├── hospitals/route.ts    # WA Health SLIP hospital data
│       ├── download-signs/route.ts# Sign data download
│       ├── export-pdf/route.ts    # Work zone report export
│       ├── sync-data/route.ts     # Offline data sync
│       ├── documents/route.ts     # Library document management
│       ├── documents/analyze-diagrams/route.ts # TMP diagram analysis
│       ├── documents/summarize/route.ts # Document AI summarization
│       ├── ai/verify/route.ts     # AI API key verification
│       ├── ai/chat/route.ts       # AI chat completion
│       ├── qa/route.ts            # Q&A AI search endpoint
│       ├── qa-saved/route.ts      # Saved Q&A history endpoint
│       └── route.ts               # Health check endpoint
├── lib/
│   ├── offline-db.ts        # IndexedDB storage, signage corridor, sign-to-zone logic
│   ├── offline-db/           # Modular offline DB subdirectory (13 files)
│   ├── aftercare.ts         # AfterCare job/sign storage and management
│   ├── mrwa_api.ts          # MRWA ArcGIS API integration
│   ├── gps-ekf.ts           # Extended Kalman Filter for GPS
│   ├── utils.ts             # Haversine distance, bearing, direction formatting
│   ├── traffic-event-logger.ts  # Traffic event state, localStorage, Sheets sync
│   ├── traffic-counter-storage.ts # Traffic counter persistence
│   ├── qa-storage.ts        # Q&A history localStorage management
│   ├── offline-storage.ts   # Download tracking, cache verification
│   ├── emergency.ts         # Shared emergency location functions
│   ├── toilet-map.ts        # National Public Toilet Map ArcGIS data
│   ├── fire-stations.ts     # Fire station data
│   ├── contacts-storage.ts  # Contact directory storage
│   ├── cycle-timer-storage.ts # Cycle timer lap storage
│   ├── slk-marks-storage.ts # Mark SLK list storage and share text
│   ├── saved-locations-db.ts # Saved locations IndexedDB storage
│   ├── summaries-storage.ts # Document summary storage
│   ├── config.ts            # App configuration
│   ├── logger.ts            # Logging utilities
│   ├── errors.ts            # Error handling
│   ├── validation.ts        # Validation utilities
│   ├── performance.ts       # Performance monitoring
│   ├── traffic-calculations.ts # Traffic flow calculations
│   ├── max-hold-time.ts     # Max hold time enforcement
│   ├── speed-zones.ts       # Speed zone logic
│   ├── route-optimizer.ts   # Route optimization
│   ├── download-roads.ts    # Road data downloading
│   └── db.ts                # Database module
├── hooks/
│   └── useGpsTracking.ts     # GPS tracking with EKF, speed zones
└── components/
    ├── ui/                    # shadcn components
    ├── TrafficEventLoggerModal.tsx  # Traffic event logger modal
    ├── traffic-event-logger/  # Event logger sub-components
    │   ├── EventButtons.tsx
    │   ├── Counters.tsx
    │   ├── EventList.tsx
    │   ├── TimerBadge.tsx
    │   ├── ShiftSheet.tsx
    │   ├── MoreSheet.tsx
    │   └── FlasherSheet.tsx
    ├── PdfViewerModal.tsx     # PDF viewer with landscape/portrait
    ├── drive/RefreshRateToggle.tsx  # Turbo mode toggle (200ms GPS)
    ├── SettingsDrawer.tsx     # Settings drawer component
    ├── home/AmenitiesSection.tsx    # Amenities display
    ├── Onboarding.tsx         # First-run onboarding wizard
    ├── WorkZoneReport.tsx     # Work zone reporting
    ├── ReportExportModal.tsx  # Report export modal
    ├── EmergencyLocationModal.tsx  # Emergency location
    ├── TrafficCountDetailModal.tsx # Traffic count detail
    ├── IncidentsSection.tsx   # Incidents display
    ├── IncidentWarningBanner.tsx   # Incident warning banner
    └── WeatherWarningBanner.tsx    # Weather warning banner
```

---

## Data Sources

### Main Roads WA ArcGIS

| Layer | Data                                    | URL Variable         |
| ----- | --------------------------------------- | -------------------- |
| 17    | Road Network (has SLK geometry, region) | STATE_ROAD_URL       |
| 8     | Speed Zones                             | SPEED_ZONE_URL       |
| 15    | Rail Crossings                          | RAIL_CROSSING_URL    |
| 22    | Regulatory Signs                        | REGULATORY_SIGNS_URL |
| 23    | Warning Signs                           | WARNING_SIGNS_URL    |
| 18    | All Roads (for local roads)             | ALL_ROADS_URL        |

**Base URL:** `https://gisservices.mainroads.wa.gov.au/arcgis/rest/services/Projects/RoadInfo/MapServer`

### External APIs

| Data             | Source                     | Notes                                              |
| ---------------- | -------------------------- | -------------------------------------------------- |
| Weather          | Open-Meteo                 | Free, no API key                                   |
| Weather Warnings | BOM RSS (IDZ00067)         | WA land warnings, 5-min cache                      |
| Fuel Prices      | FuelWatch WA JSON API      | `/api/sites?fuelType=DSL`, daily diesel prices     |
| Hospital Data    | WA Health SLIP Services    | SLIP API key (server-side), Layers 6 & 7           |
| Toilet Data      | National Public Toilet Map | ArcGIS Feature Service, 2,714+ WA toilets          |
| Places/Amenities | Overpass API               | OpenStreetMap (fallback for hospitals/fuel/toilet) |
| Traffic Volume   | Static MRWA data           | Pre-downloaded                                     |

---

## Key Features

### GPS Calibration Tool (v5.3.0)

- New `/calibrate` page for measuring GPS lag
- Capture target position (stationary)
- Capture pass position (moving)
- Calculate lag time automatically
- Export results to CSV
- Apply lag compensation to speed zone lookahead

### Speed Zone Lookahead

- Shows upcoming speed zone changes BEFORE reaching the sign
- **Yellow border**: Speed DECREASE ahead (warning shown)
- **White border**: Current speed (no warning for increases)
- **Green border**: Community-verified override zone (pulsating ✓ icon)
- Uses GPS lag compensation for accurate timing
- Configurable lookahead time (default 5 seconds)

### Work Zone Lookup (`/` route)

1. Select region → road → SLK range
2. Get work zone coordinates
3. See TC positions (±100m from work zone)
4. View signage corridor (±700m for signs, ±100m for intersections)
5. Weather, traffic volume, nearby amenities
6. Navigate to Google Maps / Street View

### SLK Tracking (`/drive` route)

1. GPS tracking with EKF filtering
2. Real-time SLK display
3. Current speed vs speed limit
4. Speed zone lookahead (amber border = upcoming decrease)
5. Direction indicator (towards/away from destination)
6. Distance remaining and ETA
7. SLK calibration for accuracy tuning

---

## Settings (⚙️)

### GPS Calibration

- **Lag Compensation:** Applied to speed lookahead calculations
- Measured using calibration tool
- Stored in localStorage

### GPS Filtering (EKF)

| Setting             | Default | Description                           |
| ------------------- | ------- | ------------------------------------- |
| EKF Filtering       | On      | Kalman filter for smoother GPS        |
| Road Constraint     | On      | Snap predictions to road geometry     |
| Max Prediction Time | 30s     | How long to predict during GPS outage |
| Show Uncertainty    | On      | Display ±Xm accuracy                  |
| Early Warnings      | On      | Alert earlier at higher speeds        |

### Wind Gust Alert

| Setting   | Default | Description                  |
| --------- | ------- | ---------------------------- |
| Threshold | 60 km/h | Alert when gusts exceed this |

---

## Development

### Version Consistency Check

Run before committing to ensure documentation matches code version:

```bash
bun run version-check
```

Checks version consistency across:

- `src/app/page.tsx` - App header version display
- `src/app/drive/page.tsx` - Drive page version display
- `src/app/overrides/page.tsx` - Overrides page version display
- `PROJECT_CONTEXT.md` - "Current Version:" header
- `README.md` - Version history "(Current)" marker
- `worklog.md` - "Current Version:" header
- `RC1_Test_Checklist.md` - Title version

### Updating Versions

When bumping version, update ALL of these files:

1. Code files (page.tsx, drive/page.tsx, overrides/page.tsx)
2. PROJECT_CONTEXT.md "Current Version:" header
3. README.md - Add new entry to Version History with "(Current)", remove "(Current)" from previous
4. worklog.md - Add task entry, update "Current Version:" header
5. RC1_Test_Checklist.md - Update title version

### PDF Generation

The project includes PDF generation capability using Python's reportlab library.

```bash
# Setup (install reportlab)
bun run setup:pdf

# Generate User Manual PDF
python3 scripts/create_user_manual_pdf.py
```

PDF output is saved to `download/` (git-ignored)

See `scripts/README.md` for full documentation of available scripts.

---

## Offline Capability

**The core features work 100% offline after downloading data.** This is essential for Traffic Controllers working in remote areas of Western Australia where cell coverage is unreliable.

### What Works Offline

| Feature                 | Storage                  | Notes                                |
| ----------------------- | ------------------------ | ------------------------------------ |
| Work Zone Lookup        | IndexedDB                | All 69,000+ roads                    |
| GPS Tracking            | Device + IndexedDB       | EKF filtering works offline          |
| SLK Position            | Computed locally         | Direction detection works offline    |
| Speed Zones             | IndexedDB + localStorage | Includes override zones              |
| Speed Sign Overrides    | localStorage             | Full CRUD operations                 |
| AfterCare Jobs          | localStorage             | Full job and sign tracking           |
| Signage Corridor        | IndexedDB                | Signs, intersections, rail crossings |
| TC Position Calculation | Computed locally         | ±100m from work zone                 |
| Direction Detection     | Computed from GPS        | True Left/True Right                 |
| Google Maps Links       | Generated URLs           | Opens Maps app                       |
| Pavement Data           | JSON file                | Lanes, widths, shoulders             |
| Traffic Volume          | JSON file                | AADT, peak hour, heavy %             |
| Nearby Amenities        | JSON file                | Hospitals, fuel, toilets             |
| Weather (cached)        | In-memory                | 30-minute cache with timestamp       |

### What Requires Internet

| Feature              | Source         |
| -------------------- | -------------- |
| Live Weather Updates | Open-Meteo API |
| BOM Weather Warnings | RSS Feed       |
| Street View Images   | Google Maps    |

### Tips for Remote Work

1. Download data before leaving coverage area
2. Run download scripts: `node scripts/download-additional-data.js` and `node scripts/download-amenities.js`
3. Weather shows "cached" timestamp when offline
4. All core TC functions work without internet

---

## Recent Changes (v1.x)

### 1.59.0 (Current) - SWMS builder: full TMP Rev 7 risk register

- all 97 items of the TMP Rev 7 generic risk register (was 19), each mapped to the work activities it applies to
- activities for rail level crossings, pedestrians and cyclists, and detours/turning restrictions/events
- 3.2.8.2 carried 3.2.8.3's controls; risk matrix consequence labels were upside down; activity cards counted TMP references, not risks

Technical detail:

- `tmp_risk_register` rebuilt from TMP Rev 7 Table 7 (pp. 19–45) with pdfplumber table
  extraction; every sentence checked against the page text, odd rows checked against page
  images. Rows sharing a hazard/treatment cell take it from the item above (3.2.2.6, 3.2.2.8,
  3.2.4.2, 3.2.8.2, 3.2.8.4, 3.2.14.8, 3.2.19.3); 3.2.2.14 has two consequence rows (merged).
- TMP numbering slips: "3.2.24.3" on p. 36 (reversible flow) stored as 3.2.14.11 and
  "3.2.17.7" on p. 39 (mobile works) as 3.2.16.7, sources say "printed as …"; the variations
  section prints 3.2.21.1–2 then 3.2.24.3–5 (kept as printed).
- `risk_matrix.consequence_labels` now 1 Insignificant … 5 Catastrophic (TMP Table 5); `M7` added.
- Activities: new `rail-crossing` (3.2.13), `pedestrians` (3.2.12, `alertHazardTypes: []` – an
  empty list now means no alerts rather than falling back to words), `detours` (3.2.4, 3.2.17,
  3.2.18, 3.2.19.x). 95 of 97 items are used by an activity (3.2.1.1–2 are TGS design/planning).
- `matchesTmpRef` in the SWMS page; cards count matched register items.
- `scripts/check-swms-register.py`: re-reads Table 7 and lists differences from swms-data (run
  after a new TMP revision; in CLAUDE.md).

### 1.58.0 - SWMS builder: alerts by hazard type, toolbox talk, travel

- SWMS builder picks banner alerts by hazard type (one per incident, newest first) instead of word matches
- Toolbox talk card with the four most recent relevant incidents
- Travel to and from Site activity with WorkSafe WA Working Hours CoP controls
- SWMS TMP risks now quote TMP Rev 7 (were Rev 6) and come only from each activity's TMP sections
- custom hazards and include/exclude choices are kept when activities change

Technical detail:

- `src/lib/swms-alerts.ts`: `toIncidents` (one entry per incident; a Red/Amber with a linked
  Grey is folded into the Grey; notices left out; newest first), `incidentsForActivity`
  (by `alert.tc_relevance.subcategory` against the activity's `alertHazardTypes`, optional
  `alertMentions` words per type; old title-word match only as a fallback),
  `incidentsForActivities`, `HAZARD_TYPE_LABELS`. Tests in `src/lib/__tests__/swms-alerts.test.ts`.
- `public/data/swms-data.json`: `alertHazardTypes` on every activity (excavation narrows
  `construction` with `alertMentions`); new `travel` activity with `otherRiskRefs` into the new
  `other_risk_register` (WorkSafe WA Working Hours CoP 2006 p. 24 and risk tool items 1.1.4, 1.5,
  source type `cop`, rated "To be assessed" as the Code gives no rating). All 19
  `tmp_risk_register` entries re-quoted from TMP 0922-01531 Rev 7 (each sentence checked against
  the Rev 7 page text); safety plan sources Rev 7 (section 6 text unchanged).
- TMP risks match `tmpRiskRefs` only (exact item or `ref.` prefix, so 3.2.1 no longer matches
  3.2.10). Sign installation adds 3.2.1.3; lane closure adds 3.2.9 and 3.2.3.3.
- Alert entries: one per incident, rated High for Major/Catastrophic potential, Medium for
  Moderate, Low for Minor/Insignificant (banner colour if not stated). Each step scrolls to top.

### 1.57.3 - Link two more alert pairs

- two Red alerts and their Grey finals were not linked (57872 with INC-0003, 39234 with 39231), so the same incident showed twice as open

### 1.57.2 - 24 new banner alerts

- 24 MRWA banner alerts from Main Roads' email of 1 December 2026 (17 Red, 7 Grey; incidents April–November 2026), read and tagged for TC relevance – 4 direct: Traffic Controller's finger crushed loading cones onto a ute (INC-0752), Traffic Escort Warden neck injury (INC-0234), Incident Response worker's back lifting cones (INC-0616), member of public on the wrong side approaching a sidetrack (INC-0766). Each alert's details now show where it was received
- Grey notices INC-0002 and INC-0056 linked to their Red notices 57935 and 57937 (numbering changed mid-investigation); titles that start on the line above their label are read in full
- Fixed: incident dates written like "30th September" were misread: INC-0752 and three older alerts (INC-0001, 39933, 26235) now have the dates on their notices

### 1.57.1 - Automatic updates fixed

- Dependabot's automatic update pull requests failed every check because they updated npm's lock file, not bun's – Dependabot now uses bun, npm's unused package-lock.json is removed, and major versions (such as TypeScript 7) are left out of the routine updates
- GitHub's check steps moved to versions that run on Node.js 24 (Node.js 20 is being retired)

### 1.57.0 - Data dates, monthly refresh, better debug info

- Settings → Offline Data and Connection status show the date of the Main Roads data in the app and on the phone – 'Up to date' or 'Newer data available – tap Update Data'
- Connection status shows when Main Roads last changed roads, intersections and speed zones, where their server gives it
- the Main Roads data refresh runs on its own monthly and opens a pull request only when the data actually changed
- debug info showed 'Version: 4.0'; it now shows the app version, the Road ID list count, the Main Roads data date, the regions chosen, the last download result, data source toggles and a connection summary
- Technical: `src/lib/data-version.ts` (`compareDataVersions`, `dataVersionText`, `fetchAppDataDate` from `/data/metadata.json` `download_date`). The phone stores `data_date` in the IndexedDB metadata store (`storeMetadata`/`getOfflineMetadata`); `useOfflineData` exposes `dataVersion`/`checkDataVersion` and saves the last download result in localStorage `offline_last_download` (`LAST_DOWNLOAD_KEY`). `connection-status.ts`: `layerInfoUrl` on the Main Roads layers 17/6/8, `layerLastEdited()` reads `editingInfo.dataLastEditDate`/`lastEditDate`; results carry `lastEdited`. `check-data-refresh.mjs` fingerprints each file's records (keys sorted, records sorted, sha256) against HEAD and writes `changed=true|false` to `$GITHUB_OUTPUT`; the workflow (now also `schedule: '17 20 1 * *'`) skips rebuild/tests/PR when unchanged. Debug info (`generateDebugInfo` in page.tsx) is async and calls `/api/status`.

### 1.56.0 - Offline download: choose regions, real progress, keeps old data

- choose which regions to keep on the phone in Settings → Offline Data, with the size of each (all of WA is about 217 MB; Metropolitan alone 64 MB)
- progress shows the step and MB downloaded
- the download looked stuck on Metropolitan – matching speed zones and signs to each region compared every zone with every road (about 4 billion checks for Metro); now grouped by road, so it takes moments
- the download no longer clears the phone's offline data first – a failed download keeps the old data; old regions are removed only after a download finishes
- the service worker gave back an old cached copy of each data file and downloaded it again in the background (twice the data, and the first Update Data after a refresh got old data); data files now come straight from the network, and app updates no longer download the 11.6 MB speed zone file
- Technical: `src/lib/download-roads.ts` rewritten: `getDataManifest()` reads `public/data/manifest.json` (built by `scripts/build-data-manifest.mjs`; fallback region list if missing), `downloadSize()`, `fetchJsonWithProgress()` (streams the body, reports bytes; sizes from the manifest), `groupByRoad()`/`recordsForRoads()` (replaces the per-region `filter(... roads.some(...))`, O(zones×roads)). `loadStaticData(..., regionKeys)` fetches the shared files first (speed zones and signs required; pavement/traffic/amenities optional), then each region in turn, storing it over the old copy; any required failure throws. `useOfflineData.handleDownloadOfflineData` no longer calls `clearOfflineData()`; after success it calls `pruneOfflineData(regions, roadIds)` (db-core: deletes region keys not downloaded and road-keyed speedZones/railCrossings/regulatorySigns/warningSigns not in them). Region choice: localStorage `offline_regions` (null = all), `OfflineRegionPicker` in SettingsDrawer → Offline Data. `public/sw.js`: `/data/*` network-first with no new caching (old STATIC_CACHE entries used only offline); `STATIC_ASSETS` emptied (stopped fetching speed-zones.json on every install). The refresh workflow runs `build-data-manifest.mjs`.

### 1.55.2 - Local road IDs accepted

- the app refused Main Roads road IDs other than state-road style (e.g. H005) – local roads like 3060001 or 311Z003, paths and proposed roads, 68,718 of 69,496 roads – so work zone lookups and speed zones failed on them. Every Main Roads ID format is now accepted; anything else is still refused
- when the server turns a speed zone request down, or has an error, the Speed Zone Layout says so instead of 'no signal'
- Technical: `roadIdSchema` (`src/lib/validation.ts`) is now `/^(?=.*\d)[A-Z0-9]{1,8}(?:[.-][A-Z0-9]{1,5})?$/i`, which accepts all 69,496 IDs in public/data/roads-*.json (formats 9999999, 999Z999, A999, A9999, A999-A999, PROP.A999) and still refuses quotes, ';', '--', spaces and long strings (`sanitizeArcGISValue` still escapes). Used by /api/roads speedzones, segments, geometry and work-zone POST. `SpeedZoneOrigin` adds 'refused' (4xx, not retried) and 'server-error' (5xx); 'unreachable' is now only for no answer.

### 1.55.1 - Default speed zones read correctly

- Main Roads default speed zones ('50 in built-up areas or 110 outside') were read as 50 km/h – about 120,000 km of mostly rural local roads. They are now worked out from the signed zones either side (110 when there are none) and marked 'default zone – check signs' in the work zone summary, report and Speed Zone Layout. The app's offline copy is corrected at the next Main Roads data refresh
- Technical: `correctDefaultZones` moved to `src/lib/default-speed-zones.ts` (generic, no browser/Node APIs; re-exported from `offline-db/speed-zones.ts`) with `DEFAULT_ZONE_NOTE` and `DEFAULT_ZONES_IN_VIEW`. `download-roads.js` flags two-number speed texts `is_default` (110); `download:roads` then runs `bun scripts/correct-default-speed-zones.ts` to correct public/data/speed-zones.json in place. `/api/roads` `getSpeedLimit`: a live default text → `defaultZoneSpeed()` (road's zones via `roadSpeedZones`, corrected, cached 10 min) → "NNkm/h (default zone – check signs)"; `offlineSpeedLimit` and the speedzones endpoint carry `is_default`. The phone keeps `is_default` when reading IndexedDB; SpeedZoneLayoutSection adds the note when any zone in view is default. The current committed speed-zones.json predates this (defaults stored as 50, unflagged) until the next refresh.

### 1.55.0 - Refresh Main Roads data on GitHub

- GitHub → Actions → 'Refresh Main Roads data' downloads the latest Main Roads data, checks it against the current copy and opens a pull request; after merging, phones get it from Offline Data → Update Data
- removed the Admin 'Sync All' button, which never worked (the server rejected its request and the phone didn't save the data); the section now explains how data is refreshed
- road downloads ask Main Roads for GPS coordinates and stop on a Main Roads error instead of saving part of the data
- Technical: `.github/workflows/refresh-mrwa-data.yml` (workflow_dispatch; contents/pull-requests write) runs `download:roads`, `download:signage`, `download:additional`, `download:amenities` (continue-on-error, keeps old amenities), `scripts/check-data-refresh.mjs` (fails on >5% record drop vs `git show HEAD:`, empty/missing/invalid file, >95 MB, road points outside WA incl. Christmas/Cocos; road geometry is saved [lat, lon]), `build-road-regions.mjs`, `build-road-list.mjs`, `bun run test`, then commits to `mrwa-data-<date>-<run>` and `gh pr create` (falls back to a compare link if Actions can't open PRs). PRs opened with GITHUB_TOKEN don't trigger ci.yml. `download-roads.js` now sends `outSR=4326` and throws on an ArcGIS error; the three download scripts exit 1 on failure. The Admin section shows when `onGenerateDebug` is set; `onSyncAll`/`onSyncDataset` are no longer passed (`/api/admin-sync` GET only handles status/progress, and the phone never stored streamed records). `useOfflineData.syncDatasetFromMrwa` and `/api/admin-sync` are left in place, unused.

### 1.54.3 - Marine-only BOM warnings hidden

- marine-only BOM warnings (Marine Wind, Coastal Waters, Ocean Wind, Hazardous Surf) are left out of the Weather section, home-screen banner and work zone report, with a line saying how many were not shown; tsunami warnings are always kept

### 1.54.2 - BOM warnings from the IDZ00060 feed

- BOM weather warnings now come from BOM's WA warnings feed IDZ00060 – the old /wa/warnings/rss.xml address has returned a web page since BOM's new website, so warnings were never shown

### 1.54.1 - BOM warnings: working feed, never a silent 'no warnings'

- work zone report's weather warnings used an old BOM feed that refuses the app's server, so warnings could be missed – now uses BOM's WA warnings RSS feed like the Weather section
- when BOM can't be checked (refused, or a web page instead of the feed), the report and Weather section say 'Couldn't check BOM weather warnings' instead of showing no warnings; the report now also says when there are no warnings
- Connection status tests the same BOM feed and shows BOM's error code when it fails
- Technical: `src/lib/bom-feed.ts` holds `BOM_WA_WARNINGS_URL` (http://www.bom.gov.au/wa/warnings/rss.xml), `isRssFeed()` and `BOM_UNCHECKED_TEXT`. `/api/warnings` (report) dropped IDZ00067 (live server got a fast non-200 from it); both warning routes now throw when the reply isn't an RSS feed. `WarningData.error` is set by the route or by `useWorkZoneFetch.fetchWarnings` on failure; WorkZoneReport text/HTML show the unchecked text when warnings are null or errored, otherwise 'No BOM weather warnings for WA at <time>'. `describeResult` takes the HTTP status for the detail.

### 1.54.0 - Connection status under About

- Settings → About → Connection status: phone online and Wi-Fi/mobile data, app server, Main Roads map server (roads & SLKs, intersections, speed zones), Main Roads' online copy, weather, BOM warnings, Claude, and what is saved on the phone – green/amber/red with response times and what the app uses instead when Main Roads is down
- Technical: `GET /api/status` (`src/app/api/status/route.ts`, no-store, not cached by `sw.js`) runs `runAllChecks()` from `src/lib/connection-status.ts`: one-row ArcGIS queries of Main Roads layers 17/6/8 and the two ArcGIS Online copies (an ArcGIS `error` reply counts as down), Open-Meteo, the BOM WA warnings feed, and `api.anthropic.com/v1/models` without a key (any reply under 500 = up). 8 s limit each, slow above 3 s. `src/components/ConnectionStatus.tsx` (in SettingsDrawer → About) adds the phone's own state (`navigator.onLine`, `navigator.connection` type/effectiveType) and saved data (`getDetailedStats`).

### 1.53.0 - Speed zones fetched when the phone has none

- Speed Zone Layout showed '?110' and 'No MRWA speed zones loaded' on phones without downloaded offline data – the phone now fetches that road's speed zones (Main Roads, or the app's copy while Main Roads is down) and saves them for offline use
- note under the Speed Zone Layout saying where the speeds came from, or why there are none (no zones for the road, or no signal)
- Technical: new `GET /api/roads?action=speedzones&road_id=` (Main Roads layer 8 for the whole road, `resultRecordCount` 2000; falls back to `public/data/speed-zones.json` with the date from `public/data/metadata.json`). `getSpeedZones()` in `src/lib/offline-db/speed-zones.ts` calls it when IndexedDB has no zones for the road, runs `correctDefaultZones`, stores via `storeSpeedZones`, and records the origin (`getSpeedZoneSource`). A road the server has no zones for is not asked again that session; a failed fetch (no signal) retries after 2 minutes. Speed text parsing and the note wording are in `src/lib/mrwa-speed.ts`. The unused `OfflineDataSection.tsx` (its download POSTs to `/api/sync-data`, which only accepts GET) was left as is; Settings uses `useOfflineData.handleDownloadOfflineData`, which loads the app's static copy.

### 1.52.0 - Report shows what the screen shows

- the work zone report left out Sign Spacing, the Pre-start plan and the AI TGS suggestion, ignored the choices made on the Pre-start card, used the count being viewed instead of the on-site count in use, and dropped intersections when there was no signage data
- report sections Sign Spacing, Pre-start Plan (choices, worksite speed, drawings, checks, be prepared for, load-out, AI suggestion if run for those choices) and Intersections (between the TCs and in the corridor, 'None found' when empty) – built from the same code as the screen
- Settings → Export Report opens the same report; Share / Copy shares the report as a file where the phone allows it (e.g. into the Claude app)

### 1.51.0 - Vehicle lengths and triple road trains

- queue length and maximum hold time used 6 m per car and 20 m per truck; they now use MRWA CoP Table 11 lengths plus the 3 m gap (car 8.5 m, truck 22 m), so queues grow about 25-40% faster than the app showed
- 'Heavy vehicles here are mostly' choice (trucks, RAV, road trains, triples 53.5 m, quads 60 m) in the Traffic section and Pre-start plan, remembered per road and used for hold times, the report and the AI TGS suggestion
- Great Northern Hwy (H006) SLK 30-256, Muchea to Wubin: defaults to triples and warns about the 53.5 m triple road train trial until 31 Dec 2026, with clearance time and turning room warnings

### 1.50.1 - Heavy vehicle adjustment the right way round

- with more than 10% heavy vehicles the app cut the traffic volume by 20% (e.g. 39 → 31 vph), which made roads look quieter and allowed longer shuttle sections. CoP 6.11 lowers the allowable LANE volumes by 20% instead – lane capacity now compares traffic ÷ 0.8 with the normal limits, and the shuttle flow maximum (Table 15) uses the actual volume

### 1.50.0 - Suggest TGS with AI

- 🤖 Suggest TGS with AI on the Pre-start plan – sends the site facts and crew choices with the whole TMP Rev 7 drawing register and its selection checklist (Appendix F) to Claude, using the phone's key and the model chosen in AI Q&A; shows the best drawing, alternatives and drawings also needed (e.g. end of queue guidance, side road insets) with reasons, cautions and the cost; drawing numbers not in the register, or not for a BWTM crew, are left out

### 1.49.0 - Sign spacing and Ask about this site

- Sign Spacing section in the work zone results – minimum distances for the posted speed on each approach (advance warning signs, temporary speed limit signs with buffers, REDUCE SPEED, PREPARE TO STOP at the control point and before the end of the queue), each linked to its MRWA Code of Practice (March 2026) or AGTTM table
- Ask about this site – opens the AI Q&A with the road, SLKs, lanes and speeds filled in and sent with the question, with suggested questions

Technical detail: tables in `src/lib/sign-spacing.ts` were read from page images of the library Code of Practice file (which is the March 2026 edition – Table 4 p45, 6 p61, 10 p66, 12 p68) and AGTTM Part 3 Table 2.2. `siteContext` (max 600 chars, `src/lib/site-context.ts`) goes to the Claude prompt only, not the search. Note: `max-hold-time.ts` keeps PREPARE TO STOP at a fixed 100 m (John's standard on 110 km/h roads), while Table 10 gives the minimum (e.g. 45 m at 60 km/h); the Sign Spacing section shows the Table 10 minimum.

### 1.48.0 - Pre-start plan

- Pre-start plan card on the work zone screen – pick where the crew works, normal or overtaking lane and TC spacing; shows worksite speed, possible TMP Rev 7 drawings for a BWTM crew (static, day, PTCDs), TC spacing and hold time checks against the traffic count, what to be prepared for, the RF-046/047 sign load-out for both approaches, and Google Maps links
- Intersection crash history (Main Roads' online layer) on screen and in the report; the pre-start plan flags casualty crashes near the site and where the road becomes or stops being a dual carriageway

### 1.47.0 - Nearest traffic count and RF-046/047 frames from TMP Rev 7

- the traffic count used is the site closest to the work zone – each count site is placed at the cross road in its description (e.g. East of Berry Brow Rd) using Main Roads' intersections layer; screen and report show where it was taken, how far away and which direction, with a warning if it is more than 5 km away, 3+ years old or can't be placed
- RF-046/047 sign frames on the TGS screen and in the frame rules now match the TMP Rev 7 drawings (80 | ROAD WORK AHEAD; 60 | ROAD WORK AHEAD | DRIVE SLOWLY on RF-046; lowest speed frame WORKERS symbolic | REDUCE SPEED; PREPARE TO STOP | symbolic control device | DO NOT OVERTAKE) and the MMS code list is corrected

### 1.46.2 - Traffic count site and intersection names when Main Roads is down

- with Main Roads' server down, the work zone report used the first traffic count on the road (H005 at Northam showed 16,629 vehicles/day from a Perth site west of Kalamunda Rd) – it now uses a count site in the same shire (H005 SLK 100: Northam, ~6,800/day, 26% heavy) and says how it was matched
- offline traffic data looked up some highways under the wrong road id (e.g. Great Northern Hwy as H001)
- an intersection listed only under the work zone's own road name now shows Main Roads' description instead of the road's own name

### 1.46.1 - Road list when Main Roads is down

- the Road ID list was empty while Main Roads' map server is down – the region's State roads now come from the app's own road data (names, and SLK range within the region)
- road and region lists wait up to 15 s (was 5 s) so the app's backup sources can answer

### 1.46.0 - Intersections when Main Roads is down

- work zone intersections (TC zone and signage corridor) and nearby intersections now fall back to Main Roads' online intersections layer when their map server is down – cross road name, State/Local road type, SLK worked out from the road line, and crash history
- intersection lookups no longer wait without a time limit on Main Roads' map server

### 1.45.1 - Code of Practice labelled March 2026

- the library's MRWA Code of Practice was labelled May 2025 but the file is the March 2026 edition (checked against the copy from Main Roads) – now labelled March 2026; the Jan 2026 proposed updates are marked superseded

### 1.45.0 - Wheatbelt TMP Rev 7

- Wheatbelt non-complex TMP Rev 7 (July 2026 – July 2027) replaces Rev 6 – 394 pages, 249 TGS drawings incl. new IN (inspection) and IS (insets) series, in the Expanded Library, Document Library and AI Q&A
- scripts/build-tmp.py rebuilds the TMP library files from a new revision and reports what changed
- PDF viewer loads one page at a time for documents split into single-page files (the TMP)
- AI Q&A treated the regional TMP as one project's plan; TGS drawing pages now carry their drawing number and title for search
- TGS sign spacing table (MMS frame layouts) showed wrong D values – now AGTTM Part 3 Table 2.2 as printed on the TMP drawings

Technical detail:

- `public/library/mrwa/tmp/`: 394 single-page PDFs (`pages/`), webp previews (`preview/`), `catalog.json` (id `mrwa-tmp-0922-01531-rev7`), `toc.json` (sections + appendices A–F from the contents pages), `index.json`, `tgs-index.json` (15 series incl. IN, IS). Full PDF recompressed with qpdf (128 → 105 MB) and split into part 1 (pages 1–260, 50 MB) and part 2 (261–394, 55 MB). Rev 6 files removed.
- `scripts/build-tmp.py`: drawing number/title from each title block (pdftotext -bbox), speeds and implementation from the section 7.1 register, guide/emergency names from tables 45/46; checks unique drawing numbers and reports register entries without a drawing (Rev 7: LS-011).
- Registry entries keep their ids (`mrwa-tmp-wheatbelt-0922-part1/2`) and add `pageFiles` + `firstPage`; the viewer (`/library/viewer/[docId]/[pageNum]`) loads `src/lib/page-files.ts` → one page. Saved Q&A links to Rev 6 part 2 pages now point at different Rev 7 pages.
- `build-library-text.py` prefixes each TGS drawing page with "TGS drawing XX-000: title (series). Posted speed … implementation …". TMP weight in `library-search.ts` 0.5 → 0.8; chat prompt describes the generic regional TMP. 3 new accuracy cases (tmp-*).
- `MMS_Frame_Layouts.json` (docs + public): RF-046/047 TMP pages 312/313 → 335/336; spacingTable corrected.
- Rev 6 → 7: added IN-001–006, IS-001–005, LC-034–039, LS-020, MS3-016, RA-021–026, STLI-030/031; LS-011 removed (still listed in the register); RF-024/025 implementation TMI with BWTM → TMI with 3 Months Experience. TMP quirks: register lists IS-001 twice (no IS-002), RF-046 register says 70–110 km/h but the drawing says 50–110, MS2-010 title block reads MS2-0010.
- Not yet updated: `public/data/swms-data.json` cites "TMP Rev.6" risk register items; all 19 hazards are still in Rev 7 but some control wording differs.

### 1.44.5 - Live lookups keep working when Main Roads' map server is down

- GPS "Get My Location" road lookup now falls back to Main Roads' ArcGIS Online copy of the road network (region and shire filled in from the app's road data)
- work zone speed limits fall back to the app's speed zone data instead of showing Unknown
- once Main Roads' server fails, the app stops waiting on it for 3 minutes, so reports aren't held up by repeated 5-second time-outs
- nearby intersections and traffic counts give up after 6 seconds instead of hanging (intersections have no backup source; traffic counts already use the app's own data)
- `src/lib/mrwa-arcgis.ts`: `queryMrwa` (time limit; after a failure skips gisservices for 3 min), `queryRoadNetwork` (layers 24/17 → ArcGIS Online copy, RA_NAME/LG_NAME filled from `data/road-regions.json` by SLK range). Used by `/api/roads`, `/api/gps`, `/api/traffic`, `/api/nearest-intersections`. `getSpeedLimit` falls back to `public/data/speed-zones.json` ("NNkm/h", Left/Single preferred). Admin sync/download routes still call gisservices directly
- `scripts/build-road-regions.mjs` → `data/road-regions.json` (1.8 MB; 69.5k roads, 8 regions, 141 LGs); traced into the functions via `outputFileTracingIncludes`

### 1.44.4 - Road lookups survive Main Roads' map server outages

- Saved Locations Map and AfterCare's GPS lookup failed ("Could not fetch coordinates") because Main Roads' own map server stalls. Road-network lookups now fall back to the copy Main Roads publishes on ArcGIS Online
- `fetchArcGIS` in `src/app/api/roads/route.ts`: on failure of layers 24/17 at gisservices.mainroads.wa.gov.au, queries `services2.arcgis.com/cHGEnmsJ165IBJRM/.../Road_Network_SLK_Search/FeatureServer/0` (same ROAD/ROAD_NAME/START_SLK/END_SLK/CWY/NETWORK_TYPE fields, no RA_NAME; adds `CWY <> 'Right'`, `NETWORK_TYPE = 'State Road'` for layer 24, `outSR=4326`). Region (RA_NAME) queries can't fall back. (1.44.5 moved this into `src/lib/mrwa-arcgis.ts` for all routes)
- 11 Dec 2026: the gisservices layer-24 query stalled from a WA phone too; moving Vercel to syd1 (1.44.3) didn't fix it

### 1.44.3 - Server runs in Sydney

- Saved Locations Map showed "Could not fetch coordinates" for every location – the app's server ran in the USA and couldn't reach the Main Roads map service. It now runs in Sydney (Vercel region syd1), which also makes every server call quicker from WA
- `vercel.json` `regions: ["syd1"]`. Found 11 Dec 2026: `/api/roads` (regions, locate) returned 5xx from the live site while other API routes worked; GitHub's US runners also time out connecting to gisservices.mainroads.wa.gov.au. Affects every route that calls MRWA GIS from the server

### 1.44.2 - Code tidy-up

- CLAUDE.md said the Claude key is stored in Vercel – it isn't; each phone sends its own
- the 60 km/h accuracy question accepts any standard that states it
- cleared all 57 code-checker warnings; the stricter React checks are errors again so new code is checked (deliberate cases are marked with a reason)
- in-app links use the Next.js router instead of full page reloads (Library page turns, Event Logger close, Start Drive)
- ESLint 9 → 10. TypeScript 7 held back – the Next.js lint rules don't support it yet
- AfterCare page split into smaller files (no change to how it works)

### 1.44.1 - Accuracy check uses its own Claude key

- the Q&A accuracy check failed with "No Claude API key" – the app has no key of its own (each phone sends its user's key), so the check now sends the key from the GitHub secret CLAUDE_API_KEY

### 1.44.0 - AI Q&A accuracy check

- 9 questions with known answers from the standards and alerts (src/lib/qa-accuracy-cases.json), each checked against its source page
- unit test that the search finds the answer page for each question – runs free on every change
- full check that asks the real Claude and checks the answers (GitHub → Actions → "Q&A accuracy check", or node scripts/qa-accuracy.mjs) – about US$1 a run with Opus

### 1.43.3 - Package updates

- Next.js 16.1 → 16.5, React 19.0 → 19.3, react-pdf 10 → 11 (PDF viewer, with the matching pdf.js 6.5 worker), lucide-react icons 0.525 → 1.90, and in-range updates of the other packages
- test tools updated (Vitest 5, jsdom 31, jest-dom 8, Playwright 1.66, lint-staged 17)
- 30 packages and 32 interface components the app never used (charts, calendar, drag-and-drop, forms, sidebar, next-auth and others)
- test that the PDF viewer's worker file matches the installed pdf.js version
- Not updated yet (need their own testing): TypeScript 7, ESLint 10. Supersedes Dependabot PRs #30/#31 (which were based on the pre-cleanup code)
- After any react-pdf/pdfjs-dist update: `cp node_modules/pdfjs-dist/build/pdf.worker.min.mjs public/pdfjs/` (`src/lib/pdf-worker-version.test.ts` fails until done)
- three stricter React checks from the new lint rules are warnings for now (57 places in existing pages)

### 1.43.2 - One-step version bump

- `bun run bump` – sets the new version in every file and adds the CHANGELOG and history entries in one step (`scripts/bump-version.mjs`)
- CLAUDE.md and scripts/README.md describe the new command

### 1.43.1 - Alerts found when searching everything

- `searchLibrary` sets aside room for alerts before filling with standards pages: up to 5 alerts scoring ≥25% of the top document when the question uses incident words (`INCIDENT_WORDS`), otherwise up to 2 scoring ≥60%. Alerts are listed after the standards. Previously the standards' many pages crowded the alerts out

### 1.43.0 - AI Q&A searches the MRWA Safety Alerts

- `scripts/build-library-text.py` also writes `data/library-text/mrwa-banner-alerts.json` (one entry per alert: key fields + full text); `--alerts` rebuilds only that, and `banner_alerts.py add/reparse` run it
- `library-search.ts`: pages carry `group`; selecting `mrwa-banner-alerts` picks every alert; alerts weighted ×0.75 and at most 5 per answer unless only alerts are searched
- `/api/qa` lists "MRWA Safety Alerts" (category `safety-alerts`) as a selectable document; chat prompt tells Claude alerts are incident reports, not requirements
- PDF viewer opens `alert-<file name>` ids from the alerts index; alert sources show without a page number

### 1.42.1 - Corrected alert 56820

- Grey alert EQSafe 56820 replaced with the later (18 May 2026) corrected copy – incident time 11:30 AM, was 10:45 AM. Inbox now empty

### 1.42.0 - Banner alert library update; Claude prompts

- **Banner alerts:** single home `public/library/alerts-data/` (old `data/banner_alerts/pdf/` copy and `upload/` raw files removed). 139 new alerts filed from the loose PDFs in `data/` → 203 total (135 Red, 66 Grey, 2 notices). Every incident alert has a hand-checked `tc_relevance` (59 direct, 142 indirect; new `security` subcategory). 33 Red ↔ Grey pairs, incl. EQSafe→INC pairs matched by description and `MANUAL_PAIRS`
- **`scripts/banner_alerts.py`** (`add` / `reparse` / `review`) replaces `process_banner_alerts.py`: label-based table parsing for both layouts, clean bullet lists, INC numbers (`incident_number`), Blue/Purple notices (`folder: notice`, `status: info`), dates from the paired alert or text when missing (`date_estimated`)
- **Alerts page:** shows EQ# or INC number, Notices filter, Blue/Purple badges, Advice status; date sort tolerates missing dates
- **SWMS page:** supports INC numbers; Red alerts rated High (colour compare was case-sensitive)
- **Prompts:** `CLAUDE.md` (project instructions), `docs/SESSION_PROMPTS.md`, refreshed `.ai-context/`; `SESSION_STARTER.md` and `CONTINUATION_PROMPT.md` removed; `REFACTORING_WORKORDER.md` archived in `docs/archive/`
- **Scripts:** broken `update-direction`, `update-procedures`, `update-program-logic`, `update-sources` removed; `scripts/README.md` rewritten
- **Branches:** `backup-stable-v1.41.3` created (= v1.41.3)

### 1.41.4 - Repository clean-up

- Removed: `.config`, `.env`, `.accesslog`, `.stats`, `Caddyfile`, `mini-services/`, broken `roadfinder` gitlink, `examples/`, 25 root data dumps, duplicate PDFs in `download/` and root, 64 already-filed loose banner PDFs in `data/`, Prisma (`prisma/`, `src/lib/db.ts`, `db:*` scripts) and packages `@prisma/client`, `prisma`, `z-ai-web-dev-sdk`
- Scripts use the project folder (`process.cwd()` / `Path(__file__)`) instead of `/home/z/my-project`

### 1.41.3 - Offline on first visit; E2E tests fixed

- **Offline on first visit:** `ServiceWorkerRegistration` posts `CACHE_URLS` (the page's already-loaded `/_next/static/` files + current path) once the service worker is ready; `sw.js` `cacheUrls()` stores them in `CACHE_NAME`. Before, files loaded before the worker took control weren't cached, so going offline right after a first visit gave an unstyled, non-working page. Cache names unchanged (no user caches cleared)
- **E2E tests:** Main Roads WA routes (`/api/roads` regions, list, detail, POST lookup) are mocked with `e2e/fixtures/mrwa-mocks.ts` (`mockMrwaApis(page)` in each `beforeEach`) – the live MRWA service isn't reliable from CI. Mocks use `page.context().route()` and `playwright.config.ts` sets `PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS=1`, so requests through the service worker are caught while it stays active (offline tests need it). `/api/gps` mocks in gps-lookup.spec.ts also moved to `context.route`
- CI: E2E job runs on `ubuntu-24.04` (Playwright browsers unavailable on 26.04); ESLint ignores `public/**`
- Local run: 56/56 passing (two tests can be timing-sensitive with parallel workers; CI uses 1 worker + 2 retries)

### 1.41.2 - Readable card text

- `Card` (`src/components/ui/card.tsx`) default text is now `text-gray-100` instead of the light-theme `text-card-foreground` (near black). Every card in the app has a dark background, and headings without their own colour were almost invisible (Expanded Library, TMP regions)

### 1.41.1 - PDF viewer fits the screen

- `/library/viewer/[docId]/[pageNum]`: zoom starts at fit-to-width (`fitScale` from `onRenderSuccess` page width ÷ container width, max 100%); Reset, double-tap, page change and rotation return to it; panning allowed above fit
- Bottom menu hidden on `/library/viewer` (it covered the Prev/Next bar)

### 1.41.0 - Source links in saved answers

- `QaEntry.sources` (`QaSource[]`: n, docId, shortTitle, page) saved with each Claude answer; answer text saved without the source list
- `splitAnswerSources()` reads the "**Sources**" list from answers saved before v1.41 so they get links too
- Saved tab links each source to `/library/viewer/[docId]/[page]` only when the document has a PDF in `registry.json`; otherwise shows "(not in library)"

### 1.40.1 - PDF page viewer fix

- `/library/viewer/[docId]/[pageNum]` now loads the PDF.js worker from `/pdfjs/pdf.worker.min.mjs` (shipped in `public/`) instead of unpkg, which the CSP (`script-src 'self'`) blocked. Keep that file matching the installed `pdfjs-dist` version (5.4.296)

### 1.40.0 - A$ amounts

- Costs and credit can be shown in A$ (default) or US$; totals are still kept in US$ (Claude's prices) and converted at a user-editable rate (default 1 US$ = 1.43 A$, `DEFAULT_AUD_PER_USD` in `src/lib/ai-usage.ts`); stored in localStorage `claude_currency`
- A balance typed in A$ is converted to US$ for storage, so the % left doesn't depend on the rate

### 1.39.0 - Claude credit estimate

- User types the Console balance into Claude settings; `setCreditBalance()` stores it with the all-time spend at that moment; `getCreditEstimate()` = balance − spend since (this phone only)
- Shown as a bar (green / amber ≤40% / red ≤15%) in Claude settings, as "about N% credit left" under each answer, and as a warning at the top of the Ask screen at 15% or less
- Resetting totals keeps the estimate (re-based on what's left)

### 1.38.0 - Claude cost tracking

- `/api/ai/chat` returns `cost: { inputTokens, outputTokens, usd }` for each question (search-term step + answer), using list prices in `CLAUDE_PRICES_USD` (`src/lib/claude.ts`) – update these if Anthropic changes prices
- Ask screen shows tokens and estimated cost under each answer; More options shows today / this month / all-time totals for the phone (`src/lib/ai-usage.ts`, localStorage `claude_usage`)
- Exact balance is only on the Claude Console (platform.claude.com/settings/billing)

### 1.37.2 - API key clean-up

- Stray characters (emoji, spaces, quotes, line breaks) are stripped from Claude keys on the phone and in `ANTHROPIC_API_KEY`; keys that don't start with `sk-ant-` get a clear message naming where the bad key is saved

### 1.37.1 - Simpler Ask screen

- Q&A page opens on **Ask** with one question box and a **Get answer** button; the answer and its sources appear underneath
- Document choice, Claude settings and prompt-for-another-AI moved under **More options**

### 1.37.0 - Claude AI Q&A

- **AI provider:** Claude (Anthropic) replaces z.ai for `/api/ai/chat`, `/api/ai/verify`, `/api/documents/summarize`, `/api/documents/analyze-diagrams`
- **How answers are built (`/api/ai/chat`):**
  1. Claude Haiku 5.5 suggests extra search terms for the question
  2. `searchLibrary()` (BM25 over every PDF page in `data/library-text/`) picks ~16 pages (max 4 per document, ~11,000 words); project TMPs, drafts, superseded and VicRoads documents are ranked lower
  3. The chosen model answers from those pages only, citing [S#]; the route returns the cited pages as sources with viewer links
- **Keys:** `ANTHROPIC_API_KEY` env var (server, used by everyone) wins over a key saved on the phone (`claude_api_key` in localStorage). Old `ai_api_key` (z.ai) is ignored
- **Models:** `claude-opus-5-5` (default), `claude-sonnet-5-5`, `claude-haiku-5-5`; device choice in `claude_model`, server default `CLAUDE_MODEL`
- **API:** fetch to `/v1/messages`, `anthropic-version: 2026-10-21` (no temperature/top_p – removed in that version); `ANTHROPIC_BASE_URL` can point at a test server
- **Library text:** run `python3 scripts/build-library-text.py` after adding or replacing library PDFs (needs `pdftotext`); `next.config.mjs` bundles `data/library-text/` with the chat route
- **Files Added:** `src/lib/claude.ts`, `src/lib/library-search.ts`, `src/lib/ai-settings.ts`, `src/components/ClaudeAiSettings.tsx`, `scripts/build-library-text.py`, `data/library-text/`

### 1.36.0 - Mark SLK Tool

- **Mark SLK** (`/mark-slk`) — record several SLKs and send them by text, email or share sheet
  - GPS marking: `/api/gps` (MRWA Layer 17) first, `findRoadNearGps()` offline data as fallback
  - User chooses True Left (increasing SLK) or True Right (decreasing SLK) per mark; carriageway from MRWA is not used
  - Manual entry, edit, delete, clear all; optional note per mark and job heading
  - Share text: numbered list with time (date added if marks span days), road, SLK, side, note, optional Google Maps link
  - Storage: localStorage key `tc-slk-marks` (`src/lib/slk-marks-storage.ts`)
- **Menus:** added to `TOOLS_ITEMS` in `bottom-nav.tsx`, SettingsDrawer TC Tools, Settings page tools list
- **Files Added:** `src/app/mark-slk/page.tsx`, `src/lib/slk-marks-storage.ts`

### 1.35.0 - WHS Library Documents & Registry Updates

- **WHS Codes of Practice - All 4 Documents Now Available**
  - Downloaded Construction Work Code of Practice (Safe Work Australia, 13 pages)
  - Downloaded General Guide to Workplace Traffic Management (Safe Work Australia, 30 pages)
  - Working Hours CoP and Risk Tool already in library from previous session
  - Fixed construction-work-code.pdf which was an HTML error page, replaced with real PDF
- **WHS Guidance Material - SWMS Guide Now Available**
  - Downloaded SWMS Information Sheet (WorkSafe WA, 16 pages)
  - Updated Records Management Guide with file path and downloaded status
- **Registry Updates**
  - Updated registry.json: all WHS documents now have `file` paths and `downloaded: true`
  - Updated document summaries with richer content, sections, and key requirements
  - Updated summaries/index.json with processed timestamps
- **Files Changed**
  - `public/library/whs/codes-of-practice/construction-work-code.pdf` (replaced with valid PDF)
  - `public/library/whs/codes-of-practice/workplace-traffic-guide.pdf` (NEW)
  - `public/library/whs/guidance/swms-high-risk-construction.pdf` (NEW)
  - `public/library/registry.json` (updated all WHS doc entries)
  - `public/library/summaries/whs-construction-cop.json` (updated)
  - `public/library/summaries/whs-workplace-traffic.json` (updated)
  - `public/library/summaries/whs-swms-guide.json` (updated)
  - `public/library/summaries/index.json` (updated)

### 1.34.1 - Traffic Event Logger Enhancements

- **Shift Actions Enhancement**
  - Added 'Work site debrief' action below 'Pack up site'
  - Allows logging of post-worksite debriefing activities
- **On Hold Logging Enhancement**
  - Hold ON logs the start time
  - Hold OFF logs with duration included (e.g., "Hold OFF (5m 30s)")
  - Provides better tracking of hold periods for reporting
- **Advanced Flashers Improvements**
  - Removed North/South direction buttons (not typically used)
  - Renamed East → True Left, West → True Right (consistent with Australian road terminology)
  - Logging now uses user-friendly labels: "AdvFlash True Left: ON" instead of "AdvFlash EAST: ON"
- **Files Changed**
  - `src/components/traffic-event-logger/ShiftSheet.tsx` (added Work site debrief)
  - `src/lib/traffic-event-logger.ts` (hold duration logging, improved flasher labels)
  - `src/components/traffic-event-logger/FlasherSheet.tsx` (removed N/S, renamed E/W)

### 1.28.0 - Traffic Event Logger

- **Full-Screen Traffic Event Logger Modal**
  - Dark-themed modal for logging traffic control events in real-time
  - Accessible from Settings drawer → TC Tools → Traffic Event Logger
  - GPS button to update road ID and SLK from current location
- **Event Types**
  - **Sent True Left** - Log vehicle sent on True Left (increasing SLK)
  - **Sent True Right** - Log vehicle sent on True Right (decreasing SLK)
  - **RLR** - Red Light Runner, prompts for TL/TR direction
  - **Trip Out** - Log trip out event
  - **Spot Call** - GPS lookup for road/SLK at different location
  - **Shuttle Send** - Only visible when shuttle mode enabled
- **TC Assignment System**
  - Start TC TL / Start TC TR buttons to assign TC1, TC2, or TC3
  - Mutually exclusive assignments (same TC can't be assigned to both directions)
  - Selected TC shown on button: "TL (TC1)" or "TR (TC2)"
  - End TC Both clears all assignments and logs the end event
- **Counters Display**
  - TL, TR, and Total counts in single box
  - RLR and Trip Out counts
  - Time interval since last sent entry (seconds)
  - Time interval since last shuttle send (when shuttle mode active)
- **Additional Features**
  - Hold and Break timers with visual badges
  - Data Entry Suspend toggle
  - Shuttle mode toggle
  - Advanced Flashers toggles (N/S/E/W/Both)
  - Note input with TC1/TC2/TC3 presets
  - Event list with undo functionality
  - CSV export
  - Google Sheets sync with offline queue
- **Technical Implementation**
  - `src/components/TrafficEventLoggerModal.tsx` - Main modal component
  - `src/components/traffic-event-logger/` - Sub-components (EventButtons, Counters, EventList, etc.)
  - `src/lib/traffic-event-logger.ts` - State management, localStorage persistence, Sheets sync
  - GPS location captured per event with road/SLK identification
- **Files Changed**
  - `src/components/TrafficEventLoggerModal.tsx` (NEW)
  - `src/components/traffic-event-logger/EventButtons.tsx` (NEW)
  - `src/components/traffic-event-logger/Counters.tsx` (NEW)
  - `src/components/traffic-event-logger/EventList.tsx` (NEW)
  - `src/components/traffic-event-logger/TimerBadge.tsx` (NEW)
  - `src/components/traffic-event-logger/ShiftSheet.tsx` (NEW)
  - `src/components/traffic-event-logger/MoreSheet.tsx` (NEW)
  - `src/components/traffic-event-logger/FlasherSheet.tsx` (NEW)
  - `src/lib/traffic-event-logger.ts` (NEW)
  - `src/components/SettingsDrawer.tsx` (added Traffic Event Logger button)

### 1.27.0 - PDF Viewer Modal with Landscape/Portrait Support

- **Full-Screen PDF Viewer Modal**
  - Used inline styles to override Radix Dialog's default centering transform
  - Set `position: fixed`, `top: 0`, `left: 0`, `width: 100vw`
  - Override CSS custom properties `--tw-translate-x` and `--tw-translate-y` to neutralize Tailwind translate classes
- **Orientation Detection**
  - Added `isLandscape` state variable detecting `window.innerWidth > window.innerHeight`
  - ResizeObserver updates on orientation change in real-time
- **Portrait Mode Layout**
  - Height: 100vh (full screen)
  - Header: TOC button + Title | Zoom controls
  - Footer: Prev, Page Input, Next + hints
- **Landscape Mode Layout**
  - Height: 95vh (leaves space for system UI)
  - Header: TOC + Title | Prev, Page, Next | Zoom controls
  - Footer: Hidden (navigation moved to header)
- **Key Learning**: CSS custom properties (`--tw-translate-x`, `--tw-translate-y`) can override Tailwind's translate utilities
- **Files Changed**
  - `src/components/PdfViewerModal.tsx` (orientation detection, landscape layout, inline styles)

### 1.26.0 - PDF Viewer Routing, Zoom Fix, Back Button Fix, Page Offset System

- **Smart Document Routing**
  - TMP documents → `/library/[docId]/[pageNum]` (TMP image viewer)
  - PDF documents → `/library/viewer/[docId]/[pageNum]` (PDF viewer)
  - Detection based on `type` field in registry
- **Zoom Scope Fix**
  - Restructured zoom container hierarchy
  - Zoom transform now applies to inner PDF page wrapper only
  - Navigation buttons and controls stay fixed at original size
- **Back Button Fix**
  - Changed back link from `/library/${docId}` to `/library`
  - Returns to library page with all documents visible
- **Page Offset System**
  - Added `pageOffset` field to summary files
  - Physical PDF page = document page + pageOffset
  - Example: MRWA COP 2025 has cover page (offset = 1)
  - "Introduction p.16" navigates to physical page 17
- **Files Changed**
  - `src/app/library/page.tsx` (smart routing, page offset support)
  - `src/app/library/viewer/[docId]/[pageNum]/page.tsx` (zoom fix, back button fix, page offset)
  - `public/library/summaries/mrwa-cop-2025.summary.json` (added pageOffset: 1)

### 1.21.0 - Direct AI Chat for Q&A Assistant

- **AI Q&A Direct Chat Mode**
  - Configure z.ai API key in Settings for direct AI-powered answers
  - No key configured: Prompt generator mode (copy/paste to external AI)
  - Key configured: Direct AI chat with real-time responses
- **Settings → AI Assistant Section**
  - API key input with show/hide toggle
  - Enable/disable direct AI chat
  - Test Connection button to verify API key
  - Clear button to remove stored credentials
  - Security warning about localStorage storage
- **Q&A Page Dual Mode**
  - Auto-detects API key configuration
  - Shows appropriate interface based on configuration
  - Save AI responses to Q&A history
- **API Routes**
  - `/api/ai/verify` - Verify API key validity
  - `/api/ai/chat` - Chat completion endpoint
- **Files Changed**
  - `src/components/SettingsDrawer.tsx` (AI settings UI, version 1.21.0)
  - `src/app/qa/page.tsx` (dual mode support)
  - `src/app/api/ai/verify/route.ts` (NEW)
  - `src/app/api/ai/chat/route.ts` (NEW)
  - `package.json` (version 1.21.0)

### 1.20.1 - Turbo Mode for GPS Tracking

- **Turbo Mode Toggle** on SLK Tracking page
  - Fast 200ms GPS refresh for precise SLK positioning
  - One-tap toggle between Default (adaptive) and Precision (200ms) modes
  - 5-minute auto-revert with countdown timer to prevent battery drain
  - Visual feedback: pulsing green button when Turbo active
- **Use Cases**
  - Creeping up to exact SLK marker at slow speed
  - Precise positioning for signage placement
  - Finding exact work zone boundaries
- **Technical Changes**
  - Modified `getThrottleInterval()` in useGpsTracking to respect `updateInterval` setting
  - Created `RefreshRateToggle` component with auto-revert countdown
  - Added turbo mode state management to drive page
- **Files Changed**
  - `src/hooks/useGpsTracking.ts` (precision mode override in throttle)
  - `src/components/drive/RefreshRateToggle.tsx` (NEW)
  - `src/app/drive/page.tsx` (turbo mode state, toggle UI)
  - `src/components/SettingsDrawer.tsx` (version 1.20.1)
  - `package.json` (version 1.20.1)

### 1.20.0 - Phase 4 Optimization: Type Safety & Lint Hygiene

- **TypeScript strict mode fully enabled**
  - Changed `noImplicitAny: false` → `true` in tsconfig.json
  - Fixed 4 implicit any type errors with proper type annotations
- **ESLint zero-warning baseline achieved** (18 → 0 warnings)
  - Fixed 3 genuine React hooks dependency bugs:
    - `src/app/manual/page.tsx` — Added `sections` to useMemo deps
    - `src/app/page.tsx` — Added `updateSelectedRegion` to useEffect deps
    - `src/hooks/useGpsTracking.ts` — Added `state.roadInfo` to useEffect deps
  - Documented 14 intentional omissions with eslint-disable comments
- **Build verification clean**
  - TypeScript: 0 errors (with noImplicitAny: true)
  - ESLint: 0 errors, 0 warnings
  - Tests: 57 passing
  - Next.js build: successful
- **Files Changed**
  - `tsconfig.json` (noImplicitAny: true)
  - `src/app/api/incidents/route.ts` (type annotation)
  - `src/app/api/speed-compare/route.ts` (type annotation)
  - `src/lib/mrwa_api.ts` (type annotation)
  - `src/lib/offline-db.ts` (type annotation)
  - `src/app/manual/page.tsx` (useMemo deps fix)
  - `src/app/page.tsx` (useEffect deps fix + eslint-disable comments)
  - `src/hooks/useGpsTracking.ts` (fullConfig useMemo wrapper + roadInfo dep)
  - Multiple components with eslint-disable comments for intentional omissions

### RC 1.9.9 - Work Zone Report Overhaul, Traffic Override, Speed Zone Layout

- **User Traffic Count Override** on Work Zone Info page
  - Blue "Using live count data" banner with revert button
  - Swaps live count VPH/heavy% into all calculations (shuttle flow, lane capacity, max hold time, queue growth, sign distances)
  - MRWA data remains visible as reference; override clears on reset/new search
- **Traffic Count Detail Modal**
  - Tappable user traffic count rows open detail modal with full breakdown
  - "📊 Use This Count" button to transfer data into work zone calculations
- **Saved Locations Auto-Load** — recalling a location auto-triggers work zone search
- **Speed Zone Layout Graphic in HTML Report**
  - Colored CSS bar, sign position markers, intersection lines, SLK scale
  - TC Signage Position table (TC, PTS, Box PTS, SR/RNST, RWA)
  - Zone segment detail table with speed colors and source tags
- **Report Enhancements**
  - Live count data section (both text and HTML reports)
  - Traffic calculations section (effective VPH, heavy reduction, shuttle flow, lane capacity, max hold time, queue growth, sign distances)
- **Site Distance Input Fix** — defer clamping to onBlur instead of onChange
- **Report Formatting Fixes** — dark Recommended Stop colour, footer version, Close button visibility
- **National Public Toilet Map** via ArcGIS (2,714+ WA toilets)
- **Files Changed**
  - `src/app/page.tsx` (override, modal, reports, speed zone layout, site distance fix)
  - `src/app/traffic-counter/page.tsx` (site distance fix)
  - `src/lib/toilet-map.ts` (NEW - ArcGIS toilet data)
  - `src/app/api/fuel-stations/route.ts` (toilet source integration)

### RC 1.9.8 - Amenities Data Source Upgrades, Pace Rate Indicator

- **FuelWatch WA JSON API** (replacing broken RSS feed)
  - Diesel prices from `/api/sites?fuelType=DSL` endpoint
  - RSS feed silently ignored diesel (returned ULP prices instead)
  - 459 diesel stations statewide with accurate daily pricing
  - Fuel type code mapping: DL→DSL, ULP, PULP, BDL, 98R, LPG, E85
- **WA Health SLIP Services** for hospital data (replacing Overpass for hospitals)
  - Accurate ED status, hospital type, bed counts, addresses
  - Nursing posts included for remote/regional work zones
- **Three-Source Amenity Architecture** with smart fallback chain
  - Hospital: WA Health SLIP → Overpass fallback
  - Fuel: FuelWatch WA JSON API + Overpass merge (200m dedup)
  - Toilet: National Public Toilet Map ArcGIS → Overpass fallback
- **Pace Rate Indicator** on drive page
  - Time delta vs posted speed for 1km, 10km, 100km
  - Colour coded: grey (under posted), green (at posted ±2 km/h), red (over posted)
  - Hidden when speed <60 km/h or no speed limit
  - Displayed under GPS confidence accuracy line (both landscape and portrait)
- **Fuel Price Display Bug Fix**
  - Fixed 3 UI locations showing cents as dollars ($299.2/L → $2.99/L)
- **Files Changed**
  - `src/app/api/fuel-stations/route.ts` (rewritten: RSS → JSON API)
  - `src/app/page.tsx` (fuel price display fix)
  - `src/components/home/AmenitiesSection.tsx` (fuel price display fix)
  - `src/app/drive/page.tsx` (pace rate indicator, removed getMinutesPerKm/getTimeFor10km)

### RC 1.9.1 - Traffic Counter Tool

- **New Traffic Counter Tool** (`/traffic-counter`)
  - Count light and heavy vehicles separately
  - Timer with presets (3, 5, 15 minutes) or custom duration
  - Direction mode: One-way or Both-ways (True Left/True Right)
  - Live VPH (Vehicles Per Hour) calculation
  - Heavy vehicle percentage tracking
- **Features**
  - Large touch-friendly buttons for in-vehicle use
  - Haptic feedback on button press
  - Undo per counter (−1 button)
  - GPS location capture with road ID/SLK identification
  - Screen stays on during counting (Wake Lock API)
- **Reference Tables Built-In**
  - Lane Capacity (AGTTM Part 2, Table 3.1)
  - Shuttle Flow Lengths (AGTTM Part 2, Table 3.5)
  - Volume Reduction Factors (MRWA COP)
  - Queue Length Multipliers (AGTTM Part 3, Table 4.3)
- **History & Export**
  - Save counts with location, date, time, notes
  - View count history
  - Copy/share count reports
  - Export all history as JSON
- **Integration**
  - Link from TC Tools in hamburger menu (home page)
  - Link from TC Tools in drive page settings drawer
- **Files Added/Changed**
  - `src/app/traffic-counter/page.tsx` (NEW - counter interface)
  - `src/lib/traffic-counter-storage.ts` (NEW - storage management)
  - `src/app/page.tsx` (added Traffic Counter to TC Tools)
  - `src/app/drive/page.tsx` (added Traffic Counter to TC Tools)

### RC 1.9.0 - AI Q&A Assistant

- **New AI Q&A Assistant** (`/qa`)
  - Ask questions about traffic management, WHS, and road work documents
  - AI searches document abstracts for relevant information
  - Powered by z-ai-web-dev-sdk (requires internet connection)
- **Document Selection**
  - Select specific documents to search, or search all
  - Documents grouped by category for easy selection
  - Shows which documents were searched for each answer
- **Q&A History**
  - Save useful Q&A entries for future reference
  - Mark entries as favorites
  - Categorize entries with custom labels
  - Search through saved Q&A history
- **Export/Import**
  - Export Q&A history as JSON backup
  - Import Q&A history from backup
- **Integration**
  - Link from Library page header (🤖 AI Q&A button)
  - Link from Settings menu → Library section
- **Files Added/Changed**
  - `src/app/qa/page.tsx` (NEW - Q&A interface)
  - `src/app/api/qa/route.ts` (NEW - AI API endpoint)
  - `src/lib/qa-storage.ts` (NEW - localStorage management)
  - `src/app/library/page.tsx` (added AI Q&A button)
  - `src/app/page.tsx` (added Q&A link to Library section)

### RC 1.8.0 - Library Offline Status Indicators

- **Updated Offline Status Indicators**
  - 📥 (green) = Cached in browser storage - Available offline
  - 💾 (blue) = Downloaded to device - Permanently saved
  - ⚠️ (red) = Cache was cleared - Re-cache needed
- **Added Download Tracking** (`src/lib/offline-storage.ts`)
  - `DownloadedDocument` interface for tracking downloaded files
  - `markDocumentDownloaded()` - Tracks when user downloads a file
  - `isDocumentDownloaded()` - Checks if file was downloaded
  - `getDownloadedDocuments()` - Gets all downloaded document records
  - Note: Web apps cannot verify files still exist on user's device
- **Added Cache Verification**
  - `verifyCacheExists()` - Checks if cached file actually exists in Cache API
  - `getDeletedCacheIds()` - Returns IDs of documents whose cache was cleared
  - Detects when browser clears cache but localStorage tracking remains
- **Added Download Folder Tip**
  - Suggests creating `Documents/TCLibrary` folder for organized downloads
  - Shown in legend section and document info dialog
- **Files Changed**
  - `src/lib/offline-storage.ts` (downloaded tracking, cache verification)
  - `src/app/library/page.tsx` (updated indicators, cache deleted warning)

### RC 1.7.28 - Geometry-Based Intersection Verification

- **TMP Viewer Mobile Responsiveness Fix**
  - Fixed TMP viewer not working well on mobile phones
  - Replaced fixed-width TOC sidebar (320px) with mobile-friendly drawer
  - Added bottom navigation bar with Prev/Next buttons and page counter
  - All buttons have touch-friendly sizing (48px height)
  - Responsive grid: 2 columns on mobile, up to 6 on desktop
  - Keyboard navigation support (arrow keys)
- **Added geometry verification for intersecting roads**
  - Roads found via node-based matching now verified to ACTUALLY CROSS
  - Parallel roads (sharing nodes but not intersecting) are now filtered out
  - Uses segment intersection testing to confirm roads cross
  - Console logs filtered parallel roads for debugging: `[RC 1.7.28] Filtering parallel road: RoadName at SLK X.XX`
- **Technical improvements**
  - Added `segmentsIntersect()` function for line segment intersection testing
  - Added `verifyRoadsActuallyCross()` async function with ArcGIS geometry query
  - Added `checkGeometryCrosses()` for multi-feature geometry comparison
  - Source field updated to "State Road Network (Verified)" for validated roads
- **Previous RC 1.7.28 changes retained**
  - Layer 6 NODE_DESCR verification for intersection names
  - Reference road filtering (case-insensitive)
  - Duplicate intersection deduplication

### RC 1.7.17 - Emergency Location Cross Road Detection Fix

- **Created shared emergency module** (`src/lib/emergency.ts`)
  - Consolidated ~200 lines of duplicated code from page.tsx and drive/page.tsx
  - Functions: findCrossRoad(), findNearestTown(), findNearestHospital(), findNearestFireStation(), findNearestPoliceStation()
- **Fixed cross road detection using Layer 6 (Intersections)**
  - Previous issue: Emergency showing "Northam Cranbrook Rd" (parallel road) instead of "Elizabeth St" (intersecting road)
  - Root cause: ArcGIS API `resultRecordCount=50` was cutting off closer intersections
  - Fix: Increased `resultRecordCount` to 200 to capture all nearby intersections
- **Added utility functions to `src/lib/utils.ts`**
  - `getBearing()` - Calculate bearing between two GPS points
  - `getDirectionFromBearing()` - Convert bearing to cardinal direction
  - `formatDistance()` - Format meters as m or km appropriately
- **Fixed distance display bug** - was showing "100mm" instead of "100m"

### RC 1.7.14 - Emergency Location Enhancement

- **Added locality (town) name to emergency location**
  - GPS API now returns LG_NAME field from MRWA data
  - Shows town name (e.g., "Moora") instead of just region ("Wheatbelt")
- **Added nearest town distance to emergency message**
  - Queries OpenStreetMap for nearby towns/cities
  - Shows distance and cardinal direction to nearest town
  - Example: "about 7.4km southeast of Moora"
- **Distance formatting improvements**
  - Shows km for distances ≥1000m (e.g., "1.5km" instead of "1500m")
  - Removes unnecessary .0 for whole kilometers
- **Fixed cardinal direction calculation**
  - Direction now correctly shows where user is relative to town

### RC 1.6.0 - AfterCare Map View

- **New AfterCare Map Page** (`/aftercare/map`)
  - Full-screen OpenStreetMap with colored pins for all signs
  - Filter buttons: All / 🔴 Retrieval / 🟡 Maintenance / 🟢 Active
  - Colored markers indicate sign status at a glance
  - Popup details on tap: road ID, SLK, sign type, direction, description
  - Legend bar at bottom shows color meanings
  - Back button returns to AfterCare page
  - Works with GPS coordinates stored in AfterCare jobs
- **Technical Implementation**
  - Leaflet + react-leaflet for mapping
  - Dynamic imports to disable SSR (required for Leaflet in Next.js)
  - CSS-in-JS div icons for colored circle markers
  - Fixed viewport layout (`fixed inset-0`) for proper map containment
  - Auto-centers on signs, defaults to Perth if no signs

### RC 1.5.9 - Expanded Offline Data Support

- **Added offline support for additional data types**
  - Pavement data (MRWA Layer 12) - lanes, widths, shoulders
  - Traffic volume (MRWA Layer 27) - AADT, peak hour, heavy vehicles
  - Nearby amenities (OpenStreetMap) - hospitals, fuel stations, toilets
  - Weather data caching (30 minutes, shows "last updated")
- **API improvements**
  - All APIs now fall back to offline data when network unavailable
  - Added 5-second timeout to prevent indefinite hanging
  - Offline fallback checked before API calls
- **Download scripts created**
  - `scripts/download-additional-data.js` - Pavement and traffic data
  - `scripts/download-amenities.js` - OpenStreetMap amenities

### RC 1.5.8 - Report Signage Fix

- **Fixed signage corridor report showing wrong items**
  - Intersections now filtered to ±100m from work zone (was showing ±700m)
  - All signage now explicitly filtered to ±700m corridor bounds
  - Fixed text report and HTML report to use consistent filtering
- **Report improvements**
  - Total items count now reflects actual filtered items
  - Intersections shown separately with correct label

### RC 1.5.7 - Offline Startup Fix

- **Fixed app hanging on startup without internet**
  - Added `navigator.onLine` check in `fetchRegions()` before attempting API call
  - If offline, skip API entirely and load from static `metadata.json`
  - Added 5-second timeout with AbortController to prevent indefinite hanging
  - Fixed `fetchRoads()` with same offline-first logic and timeouts
  - All fallback paths now respect saved default region from localStorage
- **Result**: App now opens instantly (< 1 second) regardless of internet status

### RC 1.5.6 - Offline Data Source Toggles

- **New Offline Data Source Toggles**
  - 6 toggles to switch between online API and offline IndexedDB data
  - Toggles appear in Settings → Offline Data section after downloading data
  - Toggles persist in localStorage
  - "Reset All" button to restore defaults
- **Toggle Functions**:
  | Toggle           | ON (Offline)        | OFF (Online)             |
  | ---------------- | ------------------- | ------------------------ |
  | Roads List       | IndexedDB only      | API → IndexedDB fallback |
  | Work Zone Lookup | IndexedDB only      | API → IndexedDB fallback |
  | Speed Zones      | Show from IndexedDB | Hide from corridor       |
  | Rail Crossings   | Show from IndexedDB | Hide from corridor       |
  | Regulatory Signs | Show from IndexedDB | Hide from corridor       |
  | Warning Signs    | Show from IndexedDB | Hide from corridor       |
- **Default behavior**: All toggles OFF = online mode (preserves existing behavior)
- **Safe incremental testing**: Each component can be tested independently

### RC 1.5.3 - Work Zone Report Feature

- **New Work Zone Report Generator**
  - Added "Generate Work Zone Report" button at bottom of work zone info page
  - Creates comprehensive report including:
    - Work Zone Summary (road ID, name, SLK range, carriageway, lanes, road width)
    - Speed Zones (approach, TC positions, work zone)
    - TC Positions with coordinates and Google Maps links
    - Signage Corridor (speed signs, warning signs, rail crossings, intersections)
    - Weather data (current conditions, sun data, UV index)
    - Weather Warnings (if any BOM alerts active)
    - Traffic Volume (AADT, peak hour, heavy vehicles)
    - Nearby Amenities (hospital, fuel station, toilet)
    - Intersecting Roads in TC Zone
    - Google Maps Links
  - Report displayed in modal with Copy to Clipboard and Download buttons
  - Downloadable as timestamped .txt file

### RC 1.5.2 - Multi-Region Roads Fix

- **Fixed roads missing from regions they should be in**
  - Download script was only storing each road in its first-seen region
  - Roads like H005 (Great Eastern Hwy) span multiple regions but were only in Metropolitan
  - Fixed `processRoads()` to key by `road_id + region` instead of just `road_id`
  - Regenerated all data files with corrected logic
- **Wheatbelt now has 11 H-roads** (was 7) including H005, H006
- **Wheatbelt now has 23 M-roads** (was 17)

### RC 1.5.1 - State Roads Filter Fix

- **Fixed road dropdown showing local roads instead of state roads**
  - `getRoadsForRegion()` now filters to only return H-prefix and M-prefix roads
  - Static data files contain all roads (local + state), but dropdown should only show state roads
  - API correctly filtered but IndexedDB fallback did not
- **Fixed regions not loading when MRWA API fails**
  - Added fallback to static metadata.json for regions list
  - Better error handling in `fetchRegions()` function

### RC 1.5.0 - Nearby Signs Page & Filtered View

- **New Nearby Signs Page** (`/drive/nearby-signs`)
  - Dedicated page for viewing only signs requiring action
  - Shows only due-retrieval and due-maintenance signs
  - Job edit button layout: **Edt** | **Nav** | **Ret** | **Early** | **Del**
  - Inline SLK editing with Save/Cancel
  - Google Maps navigation per sign
  - Mark retrieved or mark due-early functionality
  - Delete sign with confirmation
  - "Open All in Google Maps" for route planning
- **Filtered View on SLK Tracking**
  - AfterCare indicator on drive page shows only signs requiring action
  - Red dot = due for retrieval, Yellow dot = due for maintenance
  - Clicking opens Nearby Signs page with full action buttons
- **AfterCare Records Display Improvements**
  - Increased from 3 to 5 records shown on SLK tracking
  - Increased font size for better readability
  - Added distance in metres for each sign
- **Type Safety Fix**
  - Fixed `getStatusInfo()` parameter type mismatch
  - Maps `SignStatus` to `ComputedJobStatus` correctly
- **Print Report Button Improvements**
  - Changed from white outline to purple background for better visibility
  - Reduced button size to match route optimization buttons
  - Moved above import/export buttons, consolidated with route buttons

### RC 1.4.0 - AfterCare Signage Tracking System

- **New AfterCare Module** (`/aftercare`)
  - Track signage placed on roads awaiting retrieval
  - Job-based organization with multiple signs per job
  - Sign categories: Surface, Speed, Hazard
  - User-defined custom sign type presets
  - True Left / True Right direction support
  - "Both sides" quick entry for same sign at same SLK
- **Retrieval Scheduling**
  - Standard: Auto-flags after 2 days
  - Scheduled Date: User-specified retrieval date
  - Maintain: Daily/Weekly/Monthly maintenance schedules
  - TBA: Indefinite until marked for retrieval
- **Status Tracking**
  - Auto-flagging for due retrieval/maintenance
  - Grouped job list by status (Due, TBA, Active, Archived)
  - Individual sign status tracking
  - Mark all retrieved or maintained
- **Navigation & Sharing**
  - Google Maps link generation for sign locations
  - Shareable job summary text
  - Export/Import all jobs (JSON backup)
- **Integration**
  - Accessible from TC Tools menu on home page
  - Works offline with localStorage persistence

### RC 1.3.0 - Set Distance & Lane Naming

- **Set Distance Feature** (renamed from SLK Meter)
  - Full screen modal display for distance tracking
  - Text link in TC Tools (not button), auto-closes settings drawer
  - Large distance displays (7xl/8xl font)
  - 3 action buttons: Set Ref | Mark | Reset (equal size, side by side)
  - Reset button in red, X button to close modal
  - Distance in 10m increments (not every meter)
  - Total distance = accumulated marks + current distance (live)
- **TC Tools Index Style**
  - Set Distance: indented text link (no underline)
  - Export Work Zone Info: moved to TC Tools, text link format
- **Lane Direction Diagram Improvements**
  - Lane names (L1, L2, etc.) for roads with 3+ lanes
  - Arrows always shown with lane name below
  - Correct curb-side numbering: L1 always closest to curb
  - INCREASING: L1 = leftmost lane
  - DECREASING: L1 = rightmost lane (reversed numbering)

### RC 1.2.26 - SLK Meter 10m Increments & Live Total

- **Distance Display Improvements**
  - Changed from 3 decimal precision (0.000m) to 10m increments (0, 10, 20, 30...)
  - Easier to read while driving
- **Total Distance Now Live**
  - Displayed prominently under current distance with same large font
  - Updates in real-time: accumulated marks + current distance from reference
  - Green color for visual distinction from current distance (cyan)
- **UI Layout**
  - Combined distance displays in single dark card
  - Total distance = sum of all marked distances + current distance

### RC 1.2.25 - SLK Meter Feature

- **SLK Meter in TC Tools Section**
  - GPS-based distance measurement from reference point
  - Current SLK and road name display via /api/gps
  - Mark button records positions with distance and SLK
  - Set Ref button updates reference point to current position
  - Reset button clears all marks and totals
  - Stop button ends GPS tracking
  - Haversine formula for accurate distance calculation
- **TC Tools Section**
  - Cyan color theme (text-cyan-400, border-cyan-500/60)
  - Collapsible, minimized by default

### RC 1.2.20 - UI Simplification & Pavement Data

- **Removed color indication from hamburger menu (☰)**
  - Previously showed green (offline ready) or gray (not ready)
  - Now shows consistent gray background
  - User feedback: color indication was annoying
- **Offline status still visible** in header text ("• Offline Ready")
- **Added pavement data to Work Zone Summary**
  - Displays number of lanes from MRWA Layer 12 (Pavement and Surfacing State)
  - Displays road width in metres
  - Added `getPavementData()` function in roads API
  - Lane count interpretation varies by carriageway type

### RC 1.2.17 - Landscape Mode Optimization

- **Landscape layout for in-vehicle phone mounts**
  - Automatic orientation detection
  - 2-column side-by-side layout when in landscape
  - Larger text for at-a-glance readability
  - Left column: SLK and road info
  - Right column: Speed/limit OR destination info
  - Compact footer bar for destination details
  - GPS signal indicator moved to header
  - Minimal "Exit" button in landscape mode
- **New useOrientation hook** for detecting screen orientation
- **Portrait layout preserved** as default

### RC 1.2.16 - Navigation Cleanup

- **Removed 3-dot menu from drive page**
  - Menu was confusing as it returned to home page
  - Clean header layout with centered title
- **Settings icon changed to hamburger menu**
  - Changed from ⋮ (three dots) to ☰ (hamburger/parallel bars)
  - Standard mobile navigation pattern
  - Color still indicates offline status (green/gray)
- **Documentation synchronized**
  - All version numbers updated
  - User manual updated for hamburger menu

### RC 1.2.15 - UI Consistency & Navigation

- **Settings Menu Icon Changed**
  - Replaced ⚙️ gear icon with ⋮ (three-dot menu)
  - Retained green/gray color coding for offline status
- **Info Line Under Titles**
  - Both pages show consistent info: `vRC 1.2.15 EKF • Offline Ready`
- **About Section Layout**
  - Version number left-justified

### RC 1.2.14 - Settings Restructure

- **Settings Sections Reorganized Alphabetically**
- **User Manual moved into About section**
- **New About Section** with contact, contributors, built with info
- **SLK Color Logic Updated** (White = no destination)

### RC 1.2.13 - GPS Indicator Refinement

- **Moved GPS signal strength indicator**
  - Relocated from header to SLK Tracking status position
  - Replaced redundant "Active" text indicator with signal bars
  - Shows "Waiting for GPS..." while acquiring position
  - Shows "Inactive" when tracking is stopped
- **Version:** RC 1.2.13

### RC 1.2.12 - UI/UX Refinements

- **Settings Drawer Visual Hierarchy**
  - Replaced +/- with rotating chevron icons (›) for expand/collapse
  - Added 4px colored left border accent on expanded sections
  - Each section has its own accent color (blue, purple, orange, gray, amber)
  - Cleaner section headers with border-b styling
- **GPS Status Indicator** (Drive page)
  - Added signal strength indicator in header when tracking active
  - Shows 5 bars with color coding based on GPS accuracy
  - Green (excellent <10m), Yellow (fair <20m), Orange (poor <30m), Red (very poor ≥30m)
  - Tooltip shows exact accuracy value on hover
- **Version:** RC 1.2.12

### RC 1.2.11 - Settings Cleanup

- **Moved Debug button to Admin Data Sync section**
  - Debug button now inside minimized Admin Data Sync section
  - Cleaner Settings drawer with less clutter
- **Version:** RC 1.2.11

### RC 1.2.10 - User Manual Cleanup

- **Removed distracting sticky Quick Reference footer**
  - Footer was always visible at bottom and distracting
  - Quick Reference info still available in Section 10 of manual
- **Version:** RC 1.2.10

### RC 1.2.9 - User Manual Hybrid Approach

- **User Manual redesigned with Hybrid Approach**
  - **Search functionality** - Filter sections by keyword, title, or content
  - **Quick nav chips** - One-tap access to common sections (Intro, Offline, GPS, Settings, Fix)
  - **View toggle** - Switch between Accordion (one at a time) and Full (scrollable) views
  - **Quick Reference footer** - Always-visible key info (directions, colors, distances)
- **Version:** RC 1.2.9

### RC 1.2.8 - Settings Bottom Sheet Drawer

- **Settings converted to Bottom Sheet Drawer**
  - Replaced inline settings dialog with mobile-friendly bottom sheet drawer
  - Swipe down to close, tap outside to dismiss
  - Cleaner UI with more screen space for main content
- **User Manual removed from Settings**
  - User Manual has its own dedicated button (📖) in the header
  - Removed redundant link from Settings menu
- **Version:** RC 1.2.8

### RC 1.2.7 - Settings Reorganization Fix

- **FIXED: Implemented documented RC 1.2.6 changes that were not applied to code**
- **Tools Menu Removed**
  - Removed Tools menu (🔧) from /drive page header
  - Removed unused `showTools` state variable
- **Settings Categories Reorganized** (now with collapsible sections):
  - Offline Data (📦) moved to TOP, expanded by default
  - GPS & Tracking (📍) - minimized by default, contains Speed Display toggle + GPS Filtering + GPS Calibration
  - Speed Zone Overrides (🔧) - minimized by default
  - Preferences (⚙️) - minimized by default, contains Default Region + Wind Gust Threshold
  - User Manual (📖) - link button at bottom
  - Admin Data Sync - minimized by default
- **Version:** RC 1.2.7

### RC 1.2.6 - Settings Reorganization (Documentation Only)

- **Documented but not implemented** - Changes were added to PROJECT_CONTEXT.md but code was not updated
- See RC 1.2.7 for actual implementation

### RC 1.2.4 - Unified SLK Tracking Display

- **Speed Display Toggle**
  - Moved speed display toggle from home page to SLK tracking page
  - Toggle in Settings controls visibility of speed/limit during tracking
  - Defaults to OFF (hidden by default)
- **Unified Location Display (Option B)**
  - Single adaptive display that changes based on scenario:
    - **No target:** Large SLK + road info
    - **Target on same road:** SLK + target info + distance + ETA + navigation
    - **Target on different road:** SLK + road info + destination section
  - Removed redundant Current Location and Trip Progress boxes
  - Cleaner, more compact layout
- **Target Tracking Layout Improvements**
  - Target SLK shown below road name (small, cyan/light blue)
  - Format: "Target: 47.00 SLK"
  - Distance display as large text below road info
  - Distance in metres if < 1km, kilometres if ≥ 1km
  - ETA full width (speed removed from this section)
  - Navigation buttons at bottom

### RC 1.2.3 - Speed Display Toggle (Superseded)

- **Speed Display on Home Page**
  - Initial implementation on home page (moved to /drive in RC 1.2.4)
  - Toggle in Settings to show current speed and posted speed
  - Defaults to OFF

### RC 1.2.2 - User Manual Page

- **User Manual Page** (`/manual`)
  - Added comprehensive HTML-based user manual
  - Mobile-friendly, collapsible sections
  - Covers all features including offline capability
  - Includes troubleshooting guide and quick reference
- **Header Icon**
  - Added 📖 book icon to header on all pages
  - Opens user manual instantly in browser
  - No download required (HTML format)

### 2026-03-04 - Documentation Sync & PDF Generation

- **Documentation Audit**
  - Identified version drift: worklog.md showed RC 1.0.4, code was RC 1.2.1
  - Updated README.md with missing RC 1.2.1 entry
  - Updated PROJECT_CONTEXT.md with 8 missing API routes
  - Updated RC1_Test_Checklist.md to RC 1.2.1
  - All Word documents regenerated to RC 1.2.1
- **Version Check Script**
  - Created `scripts/version-check.sh` for automated consistency checking
  - Added `version-check` and `docs-check` npm scripts
  - Prevents future documentation drift
- **PDF Generation Skill**
  - Added Python reportlab library for PDF generation
  - Created `scripts/create_user_manual_pdf.py`
  - Added `setup:pdf` npm script
  - Created `scripts/README.md` documenting all scripts
- **User Manual**
  - Created comprehensive user manual (Word + PDF)
  - Covers all features including offline capability
  - Includes troubleshooting guide and quick reference
  - Saved to `download/`

### RC 1.2.1 - Override Zone Visual Indicator

- **Pulsating icon for override zones**
  - When driving through a community-verified speed zone, a pulsating ✓ icon appears
  - Green border around speed limit circle indicates override zone
  - "VERIFIED" label and "Community Verified Zone" text provide clear indication
  - Helps drivers distinguish MRWA data from field-verified speed zones
  - Added `currentOverrideZone` computed value in drive page using `useMemo`
- **Fixed default sign direction bug**
  - Issue: `DEFAULT_SIGNS` in overrides page had `direction: "True Right"` instead of `"True Left"`
  - This would have created INVERTED speed zones (wrong carriageway assignments)
  - Changed all 4 M031 signs to `direction: "True Left"`
  - Changed form default from `True Right` to `True Left`
  - Validated `signsToSpeedZones()` correctly processes double-sided signs

### RC 1.2.0 - Speed Sign Override System

- **Fixed double-sided sign interpretation**
  - Issue: `signsToSpeedZones()` only used `front_speed`, ignored `back_speed`
  - Fix: Double signs with different speeds now create TWO zones (one per direction)
  - Double signs with same speeds create ONE Single carriageway zone
- **Fixed carriageway mapping**
  - Corrected: True Left = Left Carriageway = INCREASING SLK
  - Corrected: True Right = Right Carriageway = DECREASING SLK
  - Updated `signsToSpeedZones()` and `getSpeedLimitForDirection()` functions
- **Mobile export fix**
  - File downloads create empty files on some mobile browsers
  - Solution: Export displays data in textarea for copy/paste
  - Added "Copy to Clipboard" button for reliable mobile export
- **Merged context files**
  - Merged AI_CONTEXT.md into PROJECT_CONTEXT.md for single source of truth
  - Added domain expertise prompt and terminology reference
- **New features in overrides page**
  - Add/Edit/Delete speed signs
  - Import from JSON file
  - Export with copy/paste (mobile-friendly)
  - Clear all data option

### RC 1.0.2 - Bug Fix Release

- **Fixed road priority causing opposite problem**
  - Issue: RC 1.0.1 was preferring State Roads even when far away (e.g., 103m)
  - Fix: Priority now only applies as tiebreaker when distances are within 50m
  - If State Road is 103m away and Local Road is 20m away → Local Road is selected (correct)
  - If State Road is 50m away and Local Road is 45m away → State Road is selected (correct)
- **Added automatic data clearing before download**
  - IndexedDB is now cleared before downloading new data
  - Prevents corruption from partial/incomplete previous downloads
- Root cause of original issue was corrupt IndexedDB data, not priority logic

### RC 1.0.1 - Bug Fix Release

- **Fixed GPS tracking prioritizing Local Roads over State Roads**
  - Issue: GPS tracking was incorrectly matching nearby Local Roads instead of State Roads (M-roads, H-roads)
  - Root cause: `findRoadNearGps()` simply returned the closest road without considering road importance
  - Fix: Added `getRoadTypePriority()` function to prioritize State Roads over Local Roads
  - Priority order: State Roads (1) > Regional Roads (2) > Local Roads (3) > Miscellaneous (4)
  - Example: M031 at SLK 64.64 is now correctly matched instead of nearby Seabrook St
- Added `worklog.md` for tracking development history
- Updated documentation with road priority system details

### RC 1.0 - Release Candidate

- **Official Release Candidate for production deployment**
- All UI/UX finalized and documented
- Complete feature set for Traffic Controller work zone operations
- Documentation:
  - TC_Work_Zone_Locator_RC1_Documentation.docx (Layout & Functionality)
  - TC_Work_Zone_Locator_Data_Sources.docx (Data Query Sources)

### v5.3.7

- **UI Improvements**
  - Local roads: Added manual road ID entry (no longer requires GPS lookup)
  - Drive page: Removed lookahead compensation message
  - Drive page: Removed Accuracy display from Current Location dialog

### v5.3.6

- **UI Improvements**
  - Changed "Back to Work Zone Locator" button from red to dark blue (consistency)
  - Updated on both drive and calibrate pages

### v5.3.5

- **UI Improvements**
  - Amenities dialog: Navigate/Street View buttons converted to small icon buttons
  - Signage Corridor: Intersections now filtered to ±100m from work zone (previously ±700m)
  - Signage Corridor: Removed Regulatory Signs section (clutter reduction)

### v5.3.4

- **UI Cosmetic Updates**
  - Changed "Start SLK Tracking" buttons from orange to dark blue
  - Work Zone Summary: Moved large buttons to small icon buttons right-justified
  - TC Positions: Moved large buttons to small icon buttons, removed coordinates
  - Cleaner, more compact layout

### v5.3.3

- **BOM Weather Warnings RSS Integration** (RESTORED)
  - Created `/api/warnings/route.ts` for BOM RSS feed fetching
  - Real-time WA land warnings from BOM RSS feed (IDZ00067)
  - Warnings displayed inline in Weather section with links
  - Warning count badge in Weather section header
  - 5-minute cache to avoid overloading BOM servers
- **Wind Gust Alert Threshold**
  - New setting to configure wind gust alert threshold (default 60 km/h)
  - Alert displayed when gusts exceed threshold
  - Important for traffic control device safety
  - Configurable threshold buttons: 40, 50, 60, 80 km/h
- **BOM Radar/Warnings Links**
  - Added quick links to BOM Radar and BOM Warnings pages
  - Links at bottom of Weather section for easy access
- **Weather Section Enhancements**
  - Wind gust value now highlighted amber when exceeding threshold
  - Better visual feedback for hazardous wind conditions

### v5.3.2

- **Bidirectional Speed Zone Detection**
  - Fixed speed zone lookahead to work in both SLK directions
  - Previously only detected speed decreases when traveling increasing SLK
  - Now correctly warns of speed decreases when traveling decreasing SLK too
  - Example: M031 SLK 67.64 has 60→90 (increasing) and 90→60 (decreasing) signs
  - Drivers approaching from either direction now get proper advance warning
- **SLK Direction Tracking**
  - Added `slkDirection` state to track 'increasing' or 'decreasing' travel
  - Display shows direction indicator (↑/↓) next to SLK value
  - Lookahead calculation uses appropriate zone boundary based on direction

### v5.3.1

- **Removed SLK Calibration Feature**
  - Removed per-road SLK offset calibration from drive page
  - SLK now displays raw GPS values without manual offset
  - Old `slkCalibrations` localStorage data cleared automatically
  - Simplified Tools menu - only Debug Info option remains
- **GPS Lag Calibration** (separate feature, kept)
  - GPS lag compensation at `/calibrate` for speed sign lookahead
  - This feature remains and is accessible from Settings menu

### v5.3.0

- **GPS Calibration Tool**
  - New `/calibrate` page for measuring GPS lag
  - Set target (stationary) and mark pass (moving)
  - Calculate lag time for speed lookahead compensation
  - Export calibration data to CSV
- **Speed Display Logic Update**
  - Yellow/amber border for approaching speed DECREASES only
  - White border for current speed or speed INCREASES
  - Shows upcoming speed limit in circle with distance countdown
- **Version Display** in app header

### v5.2.1

- **Manual Road ID Entry for Local Roads**
  - Local roads can now have road ID entered manually
  - No longer requires GPS lookup to use local roads

### v5.2.0

- **BOM Weather Warnings RSS Integration**
  - Real-time WA land warnings from BOM RSS feed (IDZ00067)
  - Warnings displayed inline in Weather section
  - Warning count badge in section header

### v5.1.x

- Track button color changes
- Intersection filtering fixes
- Speed zone lookahead feature
- EKF GPS filtering
- BOM radar/warnings links

---

## Environment Variables

None required - all APIs are free or use static data.

---

## Git Repository

`https://github.com/instructor-ship-it/roadfinder.git`

Branches: `main` (default, deployed by Vercel); `master` is older and no longer kept in sync

---

## Documentation Files

| File                                            | Description                        | Location    |
| ----------------------------------------------- | ---------------------------------- | ----------- |
| PROJECT_CONTEXT.md                              | Single source of truth (this file) | repo root   |
| README.md                                       | Project overview, version history  | repo root   |
| worklog.md                                      | Development history                | repo root   |
| RC1_Test_Checklist.md                           | Testing checklist                  | repo root   |
| TC_Work_Zone_Locator_User_Manual.pdf            | End-user documentation             | `download/` |
| TC_Work_Zone_Locator_User_Manual.docx           | End-user documentation (Word)      | `download/` |
| TC_Work_Zone_Locator_RC1_Documentation.docx     | Layout & Functionality             | `docs/`     |
| TC_Work_Zone_Locator_Data_Dictionary.docx       | Data structures                    | `docs/`     |
| TC_Work_Zone_Locator_File_Structure.docx        | Project structure                  | `docs/`     |
| TC_Work_Zone_Locator_Direction_Aware_Zones.docx | Bidirectional zones                | `docs/`     |
| TC_Work_Zone_Locator_Data_Sources.docx          | API sources                        | `docs/`     |
| TC_Work_Zone_Locator_Program_Logic.docx         | Function reference                 | `docs/`     |
| TC_Work_Zone_Locator_RC1.2.1_Supplement.docx    | RC 1.2.1 additions                 | `docs/`     |

---

## How to Update This File

After each development session:

1. Update version number if changed
2. Add entry to Recent Changes
3. Update any new features or settings
4. Commit and push to GitHub

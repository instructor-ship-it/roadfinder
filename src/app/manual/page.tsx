'use client';

import { useState, useMemo, useRef } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export default function UserManualPage() {
  const [expandedSection, setExpandedSection] = useState<string | null>('intro');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'accordion' | 'full'>('accordion');
  const sectionRefs = useRef<Record<string, HTMLElement | null>>({});

  const toggleSection = (section: string) => {
    setExpandedSection(expandedSection === section ? null : section);
  };

  const scrollToSection = (sectionId: string) => {
    setExpandedSection(sectionId);
    setTimeout(() => {
      sectionRefs.current[sectionId]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  };

  // Static content — wrapped in useMemo for stable reference identity
  const sections = useMemo(
    () => [
      {
        id: 'intro',
        title: '1. Introduction',
        keywords: ['what is', 'features', 'navigation', 'icons', 'manual', 'settings'],
        content: `
        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">What is TC Work Zone Locator?</h3>
        <p class="mb-3">TC Work Zone Locator is a mobile-first web application designed specifically for Traffic Controllers working on Western Australian roads. It helps you locate work zones, track your position in real-time, and know the speed limits for any location - even in remote areas without internet access.</p>

        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">Key Features</h3>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li><strong>Work Zone Lookup</strong> - Find coordinates for any road by SLK</li>
          <li><strong>Saved Locations</strong> - Bookmark work zones for quick recall</li>
          <li><strong>Real-time GPS Tracking</strong> - Track position with EKF smoothing</li>
          <li><strong>Speed Zone Display</strong> - See current speed limit with lookahead warnings</li>
          <li><strong>AfterCare Tracking</strong> - Track signage placed for later retrieval</li>
          <li><strong>Traffic Counter</strong> - Count vehicles and calculate lane capacity</li>
          <li><strong>Mark SLK</strong> - Record several SLKs and send them by text or email</li>
          <li><strong>Cycle Timer</strong> - Monitor truck travel times with lap times</li>
          <li><strong>Traffic Event Logger</strong> - Log TC events with timestamps and GPS</li>
          <li><strong>Document Library</strong> - Access TMP documents and regulations</li>
          <li><strong>AI Q&A Assistant</strong> - Ask questions about traffic management</li>
          <li><strong>Speed Sign Overrides</strong> - Record community-verified corrections</li>
          <li><strong>Offline Operation</strong> - Works without internet after downloading data</li>
          <li><strong>Signage Corridor</strong> - View all signage near your work zone</li>
          <li><strong>Weather Integration</strong> - Current conditions when online</li>
        </ul>

        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">Navigation</h3>
        <p class="mb-2">The home page header contains a single button:</p>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li><strong>☰ Hamburger menu</strong> - Opens Settings (bottom sheet drawer)</li>
        </ul>
        <p class="mb-3 text-sm text-gray-400">The Settings menu uses collapsible sections. Tap a section header to expand/collapse. The User Manual is accessible from Settings → About section.</p>
      `,
      },
      {
        id: 'getting-started',
        title: '2. Getting Started',
        keywords: [
          'setup',
          'download',
          'offline',
          'region',
          'location',
          'permission',
          'first time',
        ],
        content: `
        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">First-Time Setup</h3>

        <p class="mb-2"><strong>Step 1: Download Offline Data</strong></p>
        <p class="mb-3">Before using the app offline, download the road data: Tap the hamburger menu (☰) in the top-right corner. A bottom sheet drawer will slide up from the bottom. Expand the Offline Data section, tick the regions you want on the phone (each shows its size – Metropolitan alone is about 64 MB), tap "Download Data" and wait for completion. Progress shows each step and the MB downloaded. Your existing offline data is kept until the new download finishes, so a failed download (weak signal) never leaves you with nothing – just try again, on Wi-Fi if you can. The menu button turns green when ready. Swipe down or tap outside the drawer to close it.</p>
        <p class="mb-3"><strong>Where the data comes from:</strong> the app's own copy of the Main Roads data, kept with the app. It is refreshed from Main Roads on GitHub (Actions → "Refresh Main Roads data" → Run workflow, then merge the pull request it opens). After a refresh, tap "Update Data" (on Wi-Fi if you can – all of WA is about 230 MB) to get the new data on your phone.</p>
        <p class="mb-3"><strong>Is my data up to date?</strong> The top of Offline Data (and Settings → About → Connection status) shows the date of the Main Roads data in the app and on your phone: "Up to date", or "Newer data available – tap Update Data". The refresh runs on its own on the 2nd of each month and only produces new data when Main Roads has changed something. Connection status also shows when Main Roads last changed its roads, intersections and speed zones, where their server gives that date.</p>

        <p class="mb-2"><strong>Step 2: Set Default Region</strong></p>
        <p class="mb-3">In Settings, expand Preferences and find Default Region. Select your region (e.g., Wheatbelt). This region will be pre-selected each time you open the app.</p>

        <p class="mb-2"><strong>Step 3: Enable Location Access</strong></p>
        <p class="mb-3">When prompted, allow location access. This is required for GPS-based road detection, SLK tracking, and speed limit display.</p>
      `,
      },
      {
        id: 'offline',
        title: '3. Offline Capability',
        keywords: ['offline', 'remote', 'internet', 'coverage', 'works offline', 'indexeddb'],
        content: `
        <h3 class="text-lg font-semibold text-green-400 mt-4 mb-2">✓ Works Offline</h3>
        <p class="mb-3"><strong>YES! Core features work 100% offline after downloading data.</strong> This is essential for Traffic Controllers working in remote areas of Western Australia where cell coverage is unreliable.</p>

        <h4 class="font-semibold text-white mt-4 mb-2">What Works Offline:</h4>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li>Work Zone Lookup (IndexedDB)</li>
          <li>GPS Tracking (Device GPS + IndexedDB)</li>
          <li>SLK Position (computed locally)</li>
          <li>Speed Zones (IndexedDB + localStorage)</li>
          <li>Speed Sign Overrides (localStorage)</li>
          <li>AfterCare Jobs (localStorage)</li>
          <li>Traffic Counter (localStorage)</li>
          <li>Cycle Timer (localStorage)</li>
          <li>Mark SLK list (localStorage; GPS lookup uses offline road data)</li>
          <li>Traffic Event Logger (localStorage, syncs when online)</li>
          <li>Signage Corridor (IndexedDB)</li>
          <li>TC Position Calculation (computed locally)</li>
          <li>Direction Detection (from GPS)</li>
          <li>Google Maps Links (generated URLs)</li>
        </ul>

        <h4 class="font-semibold text-white mt-4 mb-2">What Requires Internet:</h4>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li>Weather Data (Open-Meteo API)</li>
          <li>BOM Weather Warnings (BOM's WA warnings RSS feed). If BOM can't be checked, the Weather section and the work zone report say so – they never show "no warnings" in that case. Check bom.gov.au or the BOM Weather app. Marine-only warnings (wind and sea on the water) are not shown; the app says how many were left out. Tsunami warnings are always shown.</li>
          <li>Nearby Amenities (Overpass API)</li>
          <li>Traffic Volume (MRWA API)</li>
          <li>Street View Images (Google Maps)</li>
          <li>AI Q&A Assistant (requires API key)</li>
        </ul>

        <h4 class="font-semibold text-white mt-4 mb-2">Tips for Remote Work:</h4>
        <ul class="list-disc list-inside space-y-1">
          <li>Download data before leaving coverage area</li>
          <li>Test the app in coverage area first</li>
          <li>All core TC functions work without internet</li>
        </ul>
      `,
      },
      {
        id: 'home',
        title: '4. Home Page - Work Zone Lookup',
        keywords: [
          'road',
          'slk',
          'region',
          'lookup',
          'search',
          'select',
          'local roads',
          'saved locations',
          'bookmark',
        ],
        content: `
        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">Selecting a Road</h3>

        <p class="mb-2"><strong>Option 1: Browse by Region</strong></p>
        <p class="mb-3">Select a region from the dropdown, then select a road ID. The road name and valid SLK range will be displayed.</p>

        <p class="mb-2"><strong>Option 2: Local Roads</strong></p>
        <p class="mb-3">Select "Local Roads" from the region dropdown (amber colored), enter the road ID manually, or use GPS to auto-detect.</p>

        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">Entering SLK Values</h3>
        <p class="mb-2"><strong>Start SLK (required):</strong> Enter the starting SLK of your work zone. Use decimal values (e.g., 67.62).</p>
        <p class="mb-3"><strong>End SLK (optional):</strong> Leave blank for single point lookup, or enter end SLK for a range.</p>

        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">Results Include:</h3>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li>Work Zone Summary (coordinates, carriageway type, lanes, road width, action buttons)</li>
          <li>Lane Direction Diagram (visual lane allocation with arrows)</li>
          <li>Road Width Breakdown (shoulders, lanes, total width)</li>
          <li>Pre-start plan – choose where the crew will work (near the centre line, near the fog line or off road), normal or overtaking lane and the distance between TCs: shows the worksite speed, the possible Wheatbelt TMP drawings for a BWTM crew, checks the TC spacing and hold time against the traffic count, lists what to be prepared for (end of queue protection, intersections, old or distant counts) and the sign load-out for RF-046/047, with Google Maps links to check driveways and barriers. <strong>🤖 Suggest TGS with AI</strong> sends the site facts and your choices, with the whole TMP Rev 7 drawing register and its selection checklist, to Claude (your key, the model chosen in AI Q&amp;A) and lists the best drawing, alternatives and drawings also needed, with reasons and things to check; only real Rev 7 drawings a BWTM crew may select are shown</li>
          <li>Heavy vehicle type – choose what most heavy vehicles on the road are (trucks 19 m, RAV 27.5 m, road trains 36.5 m, triples 53.5 m, quads 60 m; MRWA Code of Practice Table 11). Queue length and maximum hold time use these lengths plus a 3 m gap (cars 5.5 + 3 m). The choice is remembered for each road; on Great Northern Hwy between Muchea and Wubin it starts at triples because of the 53.5 m triple road train trial (until 31 Dec 2026)</li>
          <li>Traffic Volume (AADT, peak hour, heavy vehicles) – with where the count was taken and how far it is from the work zone; a warning shows if the count is more than 5 km away, 3 or more years old, or its location is unknown (then do an on-site count with the Traffic Counter)</li>
          <li>Sign Spacing (distances for the posted speed: advance warning signs, temporary speed limit signs, REDUCE SPEED, PREPARE TO STOP – each linked to its MRWA Code of Practice or AGTTM table)</li>
          <li>🤖 Ask about this site – opens the AI Q&amp;A with the road, SLKs, lanes and speeds filled in, with suggested questions</li>
          <li>Signage Corridor (intersections, signs within ±700m)</li>
          </ul>
        <p class="mb-3"><strong>📋 Report</strong> (the Report button, or Settings → Export Report) shows what the screen shows: summary, speed zones, TC positions, Sign Spacing, the Pre-start plan with the choices you made on the card (crew position, lanes, heavy vehicle type, distance between TCs), the AI TGS suggestion if you ran it for those choices, intersections (or "None found"), signage, weather, traffic with the count site, and amenities. <strong>Share / Copy</strong> sends the report as a file where the phone allows it – e.g. straight into the Claude app or an email – otherwise as text. Print gives a PDF.</p>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li>TC Positions (±100m from work zone)</li>
          <li>Weather (when online)</li>
          <li>Nearby Amenities (when online)</li>
        </ul>

        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">Lane Direction Diagram</h3>
        <p class="mb-3">The Work Zone Summary shows a visual lane diagram with direction arrows on dark grey lanes:</p>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li><span class="text-white">White arrows (↑)</span> = Traffic moving toward INCREASING SLK</li>
          <li><span class="text-yellow-400">Yellow arrows (↓)</span> = Traffic moving toward DECREASING SLK</li>
        </ul>
        <p class="mb-2"><strong>Lane allocation by carriageway:</strong></p>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li><strong>Single:</strong> Even split assumed (e.g., 4 lanes = 2 each direction)</li>
          <li><strong>Left:</strong> All lanes travel INCREASING SLK</li>
          <li><strong>Right:</strong> All lanes travel DECREASING SLK</li>
        </ul>
        <p class="text-sm text-gray-400 mb-3">Note: Odd lane counts show a warning since allocation is uncertain.</p>

        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">Road Width Breakdown</h3>
        <p class="mb-3">A visual bar shows the road width components from left to right:</p>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li><span class="text-amber-600">Amber</span> = Unsealed shoulder</li>
          <li><span class="text-gray-400">Gray</span> = Sealed shoulder</li>
          <li><span class="text-blue-400">Blue</span> = Trafficable lanes</li>
        </ul>
        <p class="text-sm text-gray-400 mb-3">Widths are from MRWA Layer 12 (Pavement and Surfacing State).</p>

        <h3 class="text-lg font-semibold text-purple-400 mt-4 mb-2">📌 Saved Locations</h3>
        <p class="mb-3">Save frequently used work zones for quick recall. After entering a road and SLK, a purple "Save Location" button appears.</p>

        <p class="mb-2"><strong>Each saved location shows:</strong></p>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li>Road ID and SLK range</li>
          <li>Road name (e.g., "Albany Highway")</li>
          <li>Custom location name</li>
          <li>Date saved with day of week (e.g., "Fri 18 Apr at 2:30 PM")</li>
        </ul>

        <p class="mb-2"><strong>Sort Options:</strong></p>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li><strong>📅 Date</strong> - Most recent first (default)</li>
          <li><strong>🛣️ Road</strong> - Sort by road ID then SLK ascending (e.g., H006, H007)</li>
        </ul>

        <p class="mb-2"><strong>Map View:</strong></p>
        <p class="mb-3">Tap the "🗺️ Map" button to see all saved locations on an interactive map. Features include:</p>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li>Purple markers for each location</li>
          <li>Tap markers for details and navigation links</li>
          <li>"Open in Google Maps" for route planning</li>
        </ul>

        <p class="text-sm text-gray-400">Unlimited locations stored in IndexedDB. Works offline.</p>
      `,
      },
      {
        id: 'drive',
        title: '5. Drive Page - GPS Tracking',
        keywords: [
          'gps',
          'tracking',
          'slk',
          'speed',
          'ekf',
          'confidence',
          'lookahead',
          'direction',
        ],
        content: `
        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">Starting GPS Tracking</h3>
        <p class="mb-3">From home page, tap the tracking icon (📍) next to your work zone, or tap "Start SLK Tracking". Grant location permission if prompted.</p>

        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">The SLK Display</h3>
        <p class="mb-2">A large SLK value shows your current position on the road. The display adapts based on whether you have a target set:</p>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li><strong>No target:</strong> Shows current SLK, road ID, and road name</li>
          <li><strong>Target on same road:</strong> Shows SLK, target info (cyan), distance to target, ETA, and navigation buttons</li>
          <li><strong>Target on different road:</strong> Shows current SLK with destination info below</li>
        </ul>

        <p class="mb-2"><strong>SLK Color Indicators:</strong></p>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li><span class="text-green-400">Green</span> = Moving towards destination</li>
          <li><span class="text-red-400">Red (pulsing)</span> = Moving away from destination</li>
          <li><span class="text-white">White</span> = No destination set</li>
        </ul>

        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">Speed Circle (if enabled)</h3>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li><span class="text-green-400">Green</span> = At or below speed limit</li>
          <li><span class="text-red-400">Red</span> = Exceeding speed limit</li>
          <li><span class="text-yellow-400">Amber border</span> = Speed decrease ahead</li>
          <li><span class="text-green-400">Green border + ✓</span> = Community-verified zone</li>
        </ul>

        <p class="mb-2"><strong>EKF Status Indicators:</strong></p>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li>● Green dot = High confidence</li>
          <li>◐ Yellow dot = Medium confidence</li>
          <li>○ Orange dot = Low confidence</li>
          <li>◈ Cyan diamond = Predicted (GPS outage)</li>
        </ul>

        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">Connection Status</h3>
        <p class="mb-3">Settings → About shows a <strong>Connection status</strong> check when you open it (tap <strong>Check now</strong> to run it again): whether the phone is online and on Wi-Fi or mobile data (if the phone reports it), whether it can reach the app's server, whether Main Roads' map server (roads & SLKs, intersections, speed zones), Main Roads' online copy, the weather services and Claude are answering, and what is saved on the phone for use without signal. Green = working, amber = slow or nothing saved, red = down – for Main Roads the line says what the app uses instead. The Main Roads checks are run by the app's server, the same way the app gets its data. The Claude check sends no key and costs nothing.</p>

        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">Speed Zone Lookahead</h3>
        <p class="mb-3">The app warns you before reaching speed zone changes. Amber border appears when approaching a speed decrease. Shows upcoming speed limit with distance countdown.</p>
        <p class="mb-3"><strong>Where the speeds come from:</strong> the Speed Zone Layout, GPS speed and Drive use speed zones saved on the phone. If the phone has none for a road (offline data not downloaded), the app fetches that road's zones once – from Main Roads, or from the app's own copy of the Main Roads data when Main Roads is down – and saves them, so the road works offline afterwards. A note under the Speed Zone Layout says where the speeds came from, or why there are none (e.g. no signal). The app's copy can be older than recent Main Roads changes: check the signs on site.</p>
        <p class="mb-3"><strong>Default speed zones:</strong> where no speed sign applies, Main Roads records the zone as "50 km/h in built-up areas or 110 km/h outside". The app works out which applies from the signed zones either side; with nothing to go on it uses 110 (more signs rather than fewer). These speeds are marked "default zone – check signs" in the work zone summary and report, and noted under the Speed Zone Layout.</p>

        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">Speed Display Toggle</h3>
        <p class="mb-3">In Settings → Preferences, you can toggle "Speed Display" to show or hide the current speed and posted speed limit during SLK tracking. Defaults to OFF.</p>
      `,
      },
      {
        id: 'tc-tools',
        title: '6. TC Tools',
        keywords: [
          'tools',
          'timer',
          'counter',
          'logger',
          'traffic',
          'cycle',
          'event',
          'mark',
          'slk',
          'sms',
          'email',
        ],
        content: `
        <h3 class="text-lg font-semibold text-cyan-400 mt-4 mb-2">Overview</h3>
        <p class="mb-3">TC Tools are specialized utilities for Traffic Controllers. Access them from the <strong>Tools</strong> button on the bottom bar, or from Settings → TC Tools section (expand the section first).</p>

        <h3 class="text-lg font-semibold text-cyan-400 mt-4 mb-2">📌 Mark SLK</h3>
        <p class="mb-2">Record several SLKs on site and send them to others by text, email or any share app.</p>
        <p class="mb-2"><strong>How to use:</strong></p>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li>Optional: type a job or description – it becomes the message heading</li>
          <li>Choose <strong>True Left</strong> (increasing SLK) or <strong>True Right</strong> (decreasing SLK) – the choice is remembered</li>
          <li>Optional: type a note, then tap <strong>Mark SLK here</strong> – GPS finds the road and SLK (offline road data is used without signal)</li>
          <li>Or tap <strong>Enter an SLK by hand</strong> for a point you are not standing at</li>
          <li>Edit ✏️ or delete 🗑️ marks, or Clear all to start again</li>
          <li>Send with <strong>Text</strong>, <strong>Email</strong>, <strong>Share…</strong> or <strong>Copy</strong> – each line shows the time, road, SLK, side and note, with optional Google Maps links</li>
        </ul>
        <p class="text-sm text-gray-400 mb-3">Use Case: Record the start and end of works or hazard locations and send them to a supervisor or crew.</p>

        <h3 class="text-lg font-semibold text-cyan-400 mt-4 mb-2">⏱️ Cycle Timer</h3>
        <p class="mb-2">Monitor truck travel times and vehicle cycles with lap timing.</p>
        <p class="mb-2"><strong>Features:</strong></p>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li>Create multiple named timers (e.g., Truck 1, Truck 2)</li>
          <li>Quick-add presets for common vehicle labels</li>
          <li>Start/Stop lap timing with one tap</li>
          <li>View lap history with min/max/average times</li>
          <li>Running timers appear at top of list</li>
          <li>Reset individual timers or clear all</li>
        </ul>
        <p class="text-sm text-gray-400 mb-3">Use Case: Track how long trucks take to travel between two points, or monitor shuttle cycle times.</p>

        <h3 class="text-lg font-semibold text-cyan-400 mt-4 mb-2">📊 Traffic Counter</h3>
        <p class="mb-2">Count vehicles and calculate lane capacity or shuttle flow requirements.</p>
        <p class="mb-2"><strong>Setup Options:</strong></p>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li><strong>Duration:</strong> 3, 5, 15 minutes, or custom (1-480 minutes)</li>
          <li><strong>Direction Mode:</strong> One direction (lane capacity) or Both ways (shuttle flow)</li>
          <li><strong>Site Distance:</strong> Distance between TC positions (for queue calculations)</li>
          <li><strong>Location:</strong> Auto-captured via GPS</li>
        </ul>
        <p class="mb-2"><strong>During Count:</strong></p>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li>Tap to count light vehicles (left side) and heavy vehicles (right side)</li>
          <li>Direction toggle for counting traffic in each direction</li>
          <li>Live VPH (vehicles per hour) calculation</li>
          <li>Reference tables available for comparison</li>
        </ul>
        <p class="mb-2"><strong>Results Include:</strong></p>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li>Total vehicles, heavy vehicle percentage</li>
          <li>VPH calculations and lane capacity assessment</li>
          <li>Recommended shuttle length (for shuttle operations)</li>
          <li>Copy results to clipboard for sharing</li>
        </ul>
        <p class="text-sm text-gray-400 mb-3">Reference tables from AGTTM Part 2 & 3 and MRWA Code of Practice are built-in.</p>

        <h3 class="text-lg font-semibold text-cyan-400 mt-4 mb-2">📝 Traffic Event Logger</h3>
        <p class="mb-2">Log TC events with timestamps, notes, and GPS coordinates.</p>
        <p class="mb-2"><strong>Quick Event Buttons:</strong></p>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li><strong>Go/Stop:</strong> Record traffic control state changes</li>
          <li><strong>RLR:</strong> Log Red Light Runner with direction (TL/TR)</li>
          <li><strong>Spot Call:</strong> Auto-captures GPS location and road ID</li>
          <li><strong>Shuttle:</strong> Toggle shuttle mode on/off</li>
        </ul>
        <p class="mb-2"><strong>Additional Events (via More menu):</strong></p>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li>Hold ON/OFF with running timer (Hold OFF logs duration, e.g., "5m 30s")</li>
          <li>Break ON/OFF with running timer</li>
          <li>Suspend/Resume operations</li>
          <li>Advanced Flasher controls (True Left, True Right, Both)</li>
        </ul>
        <p class="mb-2"><strong>Shift Actions (via Shift menu):</strong></p>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li>Shift start, Pre-start, Travel to site, Arrived at site</li>
          <li>Site setup, Wait for crew, Crew arrived, Spot for crew</li>
          <li>Crew departed, Pack up site, Work site debrief</li>
          <li>Travel to depot, Arrived at depot, Shift end</li>
        </ul>
        <p class="mb-2"><strong>Features:</strong></p>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li>TC assignment tracking (TL, TR positions)</li>
          <li>Running counters for Go/Stop/RLR events</li>
          <li>Event list with timestamps and notes</li>
          <li>Undo last event, export to CSV</li>
          <li>Google Sheets sync when online (configurable)</li>
        </ul>
        <p class="text-sm text-gray-400">Works offline - events queue locally and sync when connection is restored.</p>
      `,
      },
      {
        id: 'library',
        title: '7. Document Library',
        keywords: ['library', 'document', 'tmp', 'regulation', 'ai', 'qa'],
        content: `
        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">Accessing the Library</h3>
        <p class="mb-3">From Settings, expand the Library section to access document resources and AI tools.</p>

        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">📚 Document Registers</h3>
        <p class="mb-3">Browse and search official documents including:</p>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li>Traffic Management Plans (TMP)</li>
          <li>MRWA Codes of Practice</li>
          <li>AGTTM Guidelines</li>
          <li>Sign specifications and usage guides</li>
        </ul>

        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">🤖 AI Q&A Assistant</h3>
        <p class="mb-3">Ask questions about traffic management, sign usage, and road regulations. The Q&A page uses a tab-based layout:</p>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li><strong>Ask Tab (opens first):</strong> Type a question and tap <strong>Get answer</strong>. The answer appears underneath with the document pages it came from. Document choice, Claude settings and prompt generation are under <strong>More options</strong>.</li>
          <li><strong>Saved Tab:</strong> View, search, and manage your saved answers. Filter by favorites, expand answers, copy to clipboard.</li>
        </ul>
        <p class="mb-2"><strong>Two Modes Available:</strong></p>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li><strong>Prompt Generation Mode:</strong> No API key required. Generate a formatted prompt you can copy and paste into ChatGPT, Claude, or any AI assistant.</li>
          <li><strong>Ask Claude Mode:</strong> When Claude is set up (on the server, or with a Claude API key saved in Settings → AI Assistant), Claude searches every page of the library documents and answers from the most relevant pages. Each fact is followed by a reference like [S1]; tap a source to open that page. Choose Opus 5.5 (most accurate), Sonnet 5.5 or Haiku 5.5 in Settings. Each answer shows its estimated cost; enter your Claude credit balance in the Claude settings to see roughly how much is left.</li>
        </ul>
        <p class="mb-2"><strong>The AI assistant can help with:</strong></p>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li>Sign selection and placement</li>
          <li>TMP requirements for different work types</li>
          <li>Speed zone calculations</li>
          <li>Regulation clarifications</li>
        </ul>
        <p class="text-sm text-gray-400 mb-3">Tip: Claude's model and API key are under ⚙️ More options on the Ask screen, or in Settings → AI Assistant (Claude).</p>

        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">📖 Expanded Library</h3>
        <p class="mb-3">Access additional resources including industry guidelines, best practices, and reference materials.</p>

        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">📋 TMP Documents</h3>
        <p class="mb-3">Browse TMPs by region. The Wheatbelt non-complex TMP is <strong>Rev 7 (July 2026 – July 2027)</strong>: 394 pages with 249 TGS drawings, including the new inspection setups (IN) and traffic management insets (IS). Open the TGS tab to filter drawings by series and implementation level. AI Q&A answers that use a TGS give its drawing number, and the source link opens just that page.</p>

        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">🚨 MRWA Safety Alerts</h3>
        <p class="mb-2">Settings → Library → MRWA Alerts: over 200 Main Roads WA safety banner alerts (2022–2026).</p>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li><strong>Red / Amber</strong> – preliminary notice of an incident; <strong>Grey</strong> – final notice with contributing factors, corrective actions and lessons learnt; <strong>Notices</strong> – general safety advice</li>
          <li>Incident number shown as EQ# (older alerts) or INC-#### (2026 onwards); a Red alert with a Grey follow-up is marked Closed and linked to it</li>
          <li><strong>Direct TC</strong> filter shows incidents about traffic control itself (TC injured, TM breach, member of public in the work zone, TM setup, TC equipment)</li>
          <li>Tap an alert for full details and the original PDF</li>
          <li>The <strong>SWMS builder</strong> lists the alerts for each work activity you tick, chosen by hazard type, one per incident; a <strong>Toolbox talk</strong> card shows the four most recent to read out at the pre-start. <strong>Travel to and from Site</strong> covers driving, fatigue and stock. It holds the whole TMP Rev 7 risk register (97 items) and adds the items for each kind of work, including rail crossings, pedestrians and cyclists, and detours</li>
          <li>The <strong>AI Q&amp;A</strong> can answer questions about past incidents from the alerts – tick <strong>MRWA Safety Alerts</strong> under More options to search only the alerts</li>
        </ul>
      `,
      },
      {
        id: 'aftercare',
        title: '8. AfterCare - Signage Tracking',
        keywords: [
          'aftercare',
          'signage',
          'tracking',
          'retrieval',
          'signs',
          'job',
          'placed',
          'collect',
        ],
        content: `
        <h3 class="text-lg font-semibold text-cyan-400 mt-4 mb-2">What is AfterCare?</h3>
        <p class="mb-3">AfterCare is a signage tracking system that helps Traffic Controllers manage signs placed on roads awaiting retrieval. It tracks what signs were placed, where, and when they need to be collected.</p>

        <h3 class="text-lg font-semibold text-cyan-400 mt-4 mb-2">Accessing AfterCare</h3>
        <p class="mb-3">From Settings, expand TC Tools and tap "AfterCare Signs".</p>

        <h3 class="text-lg font-semibold text-cyan-400 mt-4 mb-2">Creating a New Job</h3>
        <p class="mb-2">Tap "➕ New Job" and enter:</p>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li><strong>Job Name</strong> - Auto-generated as "ROAD_ID - DD/MM/YYYY" (editable)</li>
          <li><strong>Road ID</strong> - e.g., M031</li>
          <li><strong>Retrieval Type</strong> - Standard (2 days), Scheduled, Maintain, or TBA</li>
        </ul>

        <h3 class="text-lg font-semibold text-cyan-400 mt-4 mb-2">Adding Signs</h3>
        <p class="mb-2">For each sign, enter:</p>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li><strong>SLK</strong> - Location on road</li>
          <li><strong>Category</strong> - Surface, Speed, or Hazard</li>
          <li><strong>Sign Type</strong> - From presets or custom</li>
          <li><strong>Side</strong> - True Left (↑) or True Right (↓)</li>
        </ul>

        <h3 class="text-lg font-semibold text-cyan-400 mt-4 mb-2">Job Status</h3>
        <ul class="space-y-1 mb-3 text-sm">
          <li><span class="text-red-400">🔴 Due for Retrieval</span> - Past scheduled date or 2-day standard</li>
          <li><span class="text-yellow-400">🟡 Due for Maintenance</span> - Maintenance interval passed</li>
          <li><span class="text-gray-400">⚪ TBA</span> - Awaiting instruction</li>
          <li><span class="text-green-400">🟢 Active</span> - Not yet due</li>
          <li><span class="text-blue-400">✓ Retrieved</span> - All signs collected</li>
        </ul>

        <h3 class="text-lg font-semibold text-cyan-400 mt-4 mb-2">Map View</h3>
        <p class="mb-3">Tap the "📍 Map" button to see all signs on a full-screen OpenStreetMap:</p>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li><span class="text-green-400">🟢 Green markers</span> - Active signs</li>
          <li><span class="text-yellow-400">🟡 Yellow markers</span> - Due for maintenance</li>
          <li><span class="text-red-400">🔴 Red markers</span> - Due for retrieval</li>
        </ul>
        <p class="mb-3 text-sm text-gray-400">Filter buttons at top show only signs of selected status. Tap any marker for sign details (road ID, SLK, sign type, direction, description).</p>

        <h3 class="text-lg font-semibold text-cyan-400 mt-4 mb-2">Drive Page Integration</h3>
        <p class="text-sm text-gray-400">When driving, a cyan banner appears if there are AfterCare signs on the current road. Shows next upcoming sign with distance.</p>
      `,
      },
      {
        id: 'overrides',
        title: '9. Speed Sign Overrides',
        keywords: [
          'override',
          'speed',
          'sign',
          'correction',
          'direction',
          'true left',
          'true right',
          'mrwa',
        ],
        content: `
        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">Why Override Speed Zones?</h3>
        <p class="mb-3">Sometimes MRWA database doesn't match physical signs due to road works, sign relocations, or data entry errors. The override system lets you record correct speed limits based on field observation.</p>

        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">Direction Reference</h3>
        <table class="w-full text-sm mb-3 border border-gray-600">
          <tr class="bg-gray-700">
            <th class="p-2 border border-gray-600">Direction</th>
            <th class="p-2 border border-gray-600">Carriageway</th>
            <th class="p-2 border border-gray-600">SLK Movement</th>
          </tr>
          <tr>
            <td class="p-2 border border-gray-600">True Left</td>
            <td class="p-2 border border-gray-600">Left Carriageway</td>
            <td class="p-2 border border-gray-600">INCREASING</td>
          </tr>
          <tr>
            <td class="p-2 border border-gray-600">True Right</td>
            <td class="p-2 border border-gray-600">Right Carriageway</td>
            <td class="p-2 border border-gray-600">DECREASING</td>
          </tr>
        </table>

        <p class="text-sm text-gray-400">Access via Settings → Speed Zone Overrides section.</p>
      `,
      },
      {
        id: 'calibrate',
        title: '10. GPS Calibration',
        keywords: ['calibrate', 'lag', 'compensation', 'gps', 'delay', 'warning', 'timing'],
        content: `
        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">What is GPS Lag?</h3>
        <p class="mb-3">GPS reports your position with a slight delay (typically 1-3 seconds). This affects the accuracy of speed zone lookahead warnings. The calibration tool measures this delay so the app can compensate.</p>

        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">How to Calibrate</h3>

        <p class="mb-2"><strong>Step 1: Set Target (Stationary)</strong></p>
        <p class="mb-3">Stand at a known location (e.g., a speed sign). Note the SLK. Tap "SET TARGET".</p>

        <p class="mb-2"><strong>Step 2: Mark Pass (Moving)</strong></p>
        <p class="mb-3">Drive past the same location. When you pass the sign, tap "MARK PASS" immediately.</p>

        <p class="mb-2"><strong>Step 3: Apply</strong></p>
        <p class="mb-3">The app calculates lag based on SLK difference. Tap "APPLY" to save to GPS settings.</p>

        <p class="text-sm text-gray-400">Recalibrate when speed warnings seem early/late, or after changing phones.</p>
      `,
      },
      {
        id: 'settings',
        title: '11. Settings',
        keywords: [
          'settings',
          'ekf',
          'filtering',
          'prediction',
          'wind',
          'gust',
          'download',
          'offline',
        ],
        content: `
        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">Accessing Settings</h3>
        <p class="mb-3">Tap the hamburger menu (☰) in the top-right corner of the home page. Settings opens as a <strong>bottom sheet drawer</strong> that slides up from the bottom. Sections are collapsible - tap a section header to expand/collapse. Swipe down or tap outside the drawer to close it.</p>

        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">Settings Sections</h3>
        <ul class="list-disc list-inside space-y-1 mb-3 text-sm">
          <li><strong>🛠️ TC Tools</strong> - Mark SLK, Cycle Timer, Traffic Counter, Event Logger, AfterCare, Set Distance</li>
          <li><strong>📚 Library</strong> - Document registers, AI Q&A, TMP documents</li>
          <li><strong>⚙️ Preferences</strong> - GPS settings, default region, wind gust threshold, speed display</li>
          <li><strong>📍 GPS & Calibration</strong> - Lag compensation, calibration tool link</li>
          <li><strong>📦 Offline Data</strong> - Download/clear road data, data source toggles</li>
          <li><strong>🔧 Speed Zone Overrides</strong> - Community corrections</li>
          <li><strong>🔄 Admin Data</strong> - How Main Roads data is refreshed, dataset counts and Debug</li>
          <li><strong>🤖 AI Assistant</strong> - API key configuration</li>
          <li><strong>ℹ️ About</strong> - App info, contact, user manual link</li>
        </ul>

        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">GPS Settings (in Preferences)</h3>
        <ul class="list-disc list-inside space-y-1 mb-3 text-sm">
          <li><strong>EKF Filtering</strong> (default On) - Kalman filter for smoother GPS</li>
          <li><strong>Show Uncertainty</strong> (default On) - Display ±Xm accuracy</li>
          <li><strong>Early Warnings</strong> (default On) - Alert earlier at higher speeds</li>
        </ul>

        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">Data Source Toggles (in Offline Data)</h3>
        <p class="mb-3">Toggle between ONLINE (live MRWA data) and OFFLINE (downloaded IndexedDB data) for each data source:</p>
        <ul class="list-disc list-inside space-y-1 mb-3 text-sm">
          <li>Roads List</li>
          <li>Work Zone Lookup</li>
          <li>Speed Zones</li>
          <li>Rail Crossings</li>
          <li>Regulatory Signs</li>
          <li>Warning Signs</li>
          <li>Amenities</li>
        </ul>

        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">Wind Gust Alert (in Preferences)</h3>
        <p class="mb-3">Set threshold for wind gust warnings. Default is 60 km/h. Options: 40, 50, 60, 80 km/h.</p>
      `,
      },
      {
        id: 'troubleshooting',
        title: '12. Troubleshooting',
        keywords: [
          'wrong road',
          'incorrect',
          'gps not working',
          'speed limit',
          'warning',
          'problem',
          'error',
          'fix',
        ],
        content: `
        <h3 class="text-lg font-semibold text-yellow-400 mt-4 mb-2">App Shows Wrong Road</h3>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li>Make sure offline data is downloaded (green menu button)</li>
          <li>Check GPS accuracy - low confidence indicates poor signal</li>
          <li>Try clearing and re-downloading data</li>
          <li>For local roads, use manual entry instead of GPS</li>
        </ul>

        <h3 class="text-lg font-semibold text-yellow-400 mt-4 mb-2">Speed Limit Incorrect</h3>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li>MRWA data may be outdated</li>
          <li>Add an override in the Overrides page</li>
          <li>Override takes precedence over MRWA data</li>
        </ul>

        <h3 class="text-lg font-semibold text-yellow-400 mt-4 mb-2">GPS Not Working</h3>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li>Check location permissions in browser settings</li>
          <li>Make sure you're not in a building or underground</li>
          <li>Wait for GPS signal (can take 30+ seconds)</li>
          <li>Try refreshing the page</li>
        </ul>

        <h3 class="text-lg font-semibold text-yellow-400 mt-4 mb-2">Speed Warnings Too Early/Late</h3>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li>Use the Calibrate page to measure GPS lag</li>
          <li>Apply the measured lag compensation</li>
          <li>Recalibrate if you change devices</li>
        </ul>

        <h3 class="text-lg font-semibold text-yellow-400 mt-4 mb-2">Offline Data Not Working</h3>
        <ul class="list-disc list-inside space-y-1 mb-3">
          <li>Check that data is downloaded (green menu button indicator)</li>
          <li>Verify data source toggles are set to OFFLINE</li>
          <li>Try clearing and re-downloading data</li>
          <li>Ensure sufficient storage space on device</li>
        </ul>

        <h3 class="text-lg font-semibold text-yellow-400 mt-4 mb-2">Event Logger Not Syncing</h3>
        <ul class="list-disc list-inside space-y-1">
          <li>Check online status indicator</li>
          <li>Verify Google Sheets integration is enabled</li>
          <li>Events queue locally and sync when connection restored</li>
          <li>Use CSV export as backup option</li>
        </ul>
      `,
      },
      {
        id: 'reference',
        title: '13. Quick Reference',
        keywords: ['reference', 'direction', 'terminology', 'colors', 'distances', 'quick'],
        content: `
        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">Direction Terminology</h3>
        <table class="w-full text-sm mb-3 border border-gray-600">
          <tr class="bg-gray-700">
            <th class="p-2 border border-gray-600">Term</th>
            <th class="p-2 border border-gray-600">Meaning</th>
          </tr>
          <tr>
            <td class="p-2 border border-gray-600">True Left</td>
            <td class="p-2 border border-gray-600">INCREASING SLK (Left Carriageway)</td>
          </tr>
          <tr>
            <td class="p-2 border border-gray-600">True Right</td>
            <td class="p-2 border border-gray-600">DECREASING SLK (Right Carriageway)</td>
          </tr>
        </table>

        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">Status Colors</h3>
        <ul class="space-y-1 mb-3 text-sm">
          <li><span class="text-green-400">● Green SLK</span> = Moving towards destination</li>
          <li><span class="text-red-400">● Red SLK (pulsing)</span> = Moving away from destination</li>
          <li><span class="text-white">● White SLK</span> = No destination set</li>
          <li><span class="text-yellow-400">◐ Amber border</span> = Speed decrease ahead</li>
          <li><span class="text-green-400">✓ Green border</span> = Community-verified zone</li>
        </ul>

        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">Key Distances</h3>
        <ul class="list-disc list-inside space-y-1 text-sm">
          <li>TC Positions: ±100m from work zone</li>
          <li>Signage Corridor: ±700m from work zone</li>
          <li>Intersections: ±100m from work zone</li>
        </ul>
        <p class="text-sm mt-2">When Main Roads' map server is down, intersections come from Main Roads' online intersections layer instead: the cross road is shown as State Road or Local Road (without its road number) and its SLK is worked out from the road line.</p>

        <h3 class="text-lg font-semibold text-blue-400 mt-4 mb-2">Keyboard Shortcuts (Drive Page)</h3>
        <ul class="list-disc list-inside space-y-1 text-sm">
          <li><strong>Space</strong> - Toggle Go/Stop (Event Logger)</li>
          <li><strong>S</strong> - Spot Call (Event Logger)</li>
          <li><strong>H</strong> - Toggle Hold (Event Logger)</li>
          <li><strong>B</strong> - Toggle Break (Event Logger)</li>
        </ul>
      `,
      },
    ],
    []
  );

  // Filter sections based on search query
  const filteredSections = useMemo(() => {
    if (!searchQuery.trim()) return sections;

    const query = searchQuery.toLowerCase();
    return sections.filter((section) => {
      const titleMatch = section.title.toLowerCase().includes(query);
      const contentMatch = section.content.toLowerCase().includes(query);
      const keywordMatch = section.keywords.some((kw) => kw.includes(query));
      return titleMatch || contentMatch || keywordMatch;
    });
  }, [searchQuery, sections]);

  // Quick nav chips for common sections
  const quickNavItems = [
    { id: 'intro', label: 'Intro', icon: '📋' },
    { id: 'tc-tools', label: 'TC Tools', icon: '🛠️' },
    { id: 'offline', label: 'Offline', icon: '📦' },
    { id: 'drive', label: 'GPS', icon: '📍' },
    { id: 'settings', label: 'Settings', icon: '☰' },
    { id: 'troubleshooting', label: 'Fix', icon: '🔧' },
  ];

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <div className="max-w-2xl mx-auto px-4 py-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <Link href="/">
            <Button size="sm" className="bg-gray-700 text-gray-300 hover:bg-gray-600">
              ← Back
            </Button>
          </Link>
          <h1 className="text-xl font-bold">User Manual</h1>
          <div className="w-16"></div>
        </div>

        <p className="text-xs text-gray-400 text-center mb-4">Version 1.35.0 • April 2026</p>

        {/* Search Bar */}
        <div className="mb-4">
          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">🔍</span>
            <Input
              type="text"
              placeholder="Search manual..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-gray-800 border-gray-700 text-white pl-10 h-10"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Quick Nav Chips */}
        <div className="flex flex-wrap gap-2 mb-4">
          {quickNavItems.map((item) => (
            <button
              key={item.id}
              onClick={() => scrollToSection(item.id)}
              className="px-3 py-1.5 bg-gray-800 border border-gray-700 rounded-full text-xs text-gray-300 hover:bg-gray-700 hover:border-blue-500 transition-colors"
            >
              {item.icon} {item.label}
            </button>
          ))}

          {/* View Toggle */}
          <div className="ml-auto flex gap-1">
            <button
              onClick={() => setViewMode('accordion')}
              className={`px-2 py-1 text-xs rounded ${viewMode === 'accordion' ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-400'}`}
            >
              ▶ Accordion
            </button>
            <button
              onClick={() => setViewMode('full')}
              className={`px-2 py-1 text-xs rounded ${viewMode === 'full' ? 'bg-blue-600 text-white' : 'bg-gray-800 text-gray-400'}`}
            >
              📄 Full
            </button>
          </div>
        </div>

        {/* Search Results Count */}
        {searchQuery && (
          <p className="text-xs text-gray-400 mb-3">
            {filteredSections.length === 0
              ? 'No results found'
              : `${filteredSections.length} section${filteredSections.length !== 1 ? 's' : ''} found`}
          </p>
        )}

        {/* Sections */}
        {viewMode === 'accordion' ? (
          <div className="space-y-2">
            {filteredSections.map((section) => (
              <div
                key={section.id}
                ref={(el) => {
                  sectionRefs.current[section.id] = el;
                }}
                className="bg-gray-800 rounded-lg border border-gray-700"
              >
                <button
                  onClick={() => toggleSection(section.id)}
                  className="w-full px-4 py-3 text-left flex items-center justify-between hover:bg-gray-750"
                >
                  <span className="font-semibold text-blue-400">{section.title}</span>
                  <span className="text-gray-400 text-xl">
                    {expandedSection === section.id ? '−' : '+'}
                  </span>
                </button>
                {expandedSection === section.id && (
                  <div
                    className="px-4 pb-4 text-sm text-gray-300"
                    dangerouslySetInnerHTML={{ __html: section.content }}
                  />
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            {filteredSections.map((section) => (
              <div
                key={section.id}
                ref={(el) => {
                  sectionRefs.current[section.id] = el;
                }}
                className="bg-gray-800 rounded-lg border border-gray-700 p-4"
              >
                <h2 className="text-lg font-semibold text-blue-400 mb-3">{section.title}</h2>
                <div
                  className="text-sm text-gray-300"
                  dangerouslySetInnerHTML={{ __html: section.content }}
                />
              </div>
            ))}
          </div>
        )}

        {/* No Results */}
        {searchQuery && filteredSections.length === 0 && (
          <div className="text-center py-8 text-gray-400">
            <p className="text-4xl mb-2">🔍</p>
            <p>No results found for "{searchQuery}"</p>
            <p className="text-sm mt-1">Try different keywords</p>
          </div>
        )}

        {/* Glossary */}
        <div className="mt-6 bg-gray-800 rounded-lg border border-gray-700 p-4">
          <h2 className="text-lg font-semibold text-blue-400 mb-3">Glossary</h2>
          <dl className="space-y-2 text-sm">
            <div>
              <dt className="font-semibold text-white">SLK (Straight Line Kilometre)</dt>
              <dd className="text-gray-400 ml-2">
                Linear reference system for road locations. Values increase from one end to the
                other.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-white">True Left / True Right</dt>
              <dd className="text-gray-400 ml-2">
                Direction terminology for WA roads. True Left = INCREASING SLK, True Right =
                DECREASING SLK.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-white">EKF (Extended Kalman Filter)</dt>
              <dd className="text-gray-400 ml-2">
                Algorithm that smooths GPS data for more accurate tracking.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-white">Override</dt>
              <dd className="text-gray-400 ml-2">
                User-recorded correction to MRWA speed zone data.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-white">IndexedDB</dt>
              <dd className="text-gray-400 ml-2">
                Browser database storing road data locally for offline access.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-white">MRWA</dt>
              <dd className="text-gray-400 ml-2">
                Main Roads Western Australia - manages WA roads and provides data.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-white">AGTTM</dt>
              <dd className="text-gray-400 ml-2">
                Australian Guide to Traffic Management - national standards for traffic control.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-white">VPH</dt>
              <dd className="text-gray-400 ml-2">
                Vehicles Per Hour - traffic volume measurement used for capacity calculations.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-white">RLR</dt>
              <dd className="text-gray-400 ml-2">
                Red Light Runner - vehicle passing through a red traffic signal.
              </dd>
            </div>
          </dl>
        </div>

        {/* Footer */}
        <div className="mt-6 text-center text-xs text-gray-500">
          TC Work Zone Locator • For Traffic Controllers in Western Australia
        </div>
      </div>
    </div>
  );
}

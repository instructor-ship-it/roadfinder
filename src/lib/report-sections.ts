/**
 * Shared pieces of the work zone screen and its report, so the report shows exactly what the
 * screen shows: Sign Spacing, the Pre-start plan (with the choices made on the card), the AI
 * TGS suggestion (if one was run) and the intersections.
 *
 * The screen components (SignSpacingSection, PrestartSection) and WorkZoneReport all build
 * from these functions.
 */

import type { CrossRoad, TrafficData, WorkZoneResult } from '@/types/shared';
import type { TrafficCountRecord } from './traffic-counter-storage';
import {
  SOURCES,
  parseSpeed,
  siteSpacing,
  reduceSpeedSignNeeded,
  controlPointWarningSpacing,
  type SpacingSource,
} from './sign-spacing';
import { describeCountSite } from './count-site';
import {
  buildPrestartPlan,
  loadOut,
  CREW_POSITIONS,
  LANE_SITUATIONS,
  type CrewPosition,
  type FrameSpec,
  type LaneSituation,
  type PrestartInput,
  type PrestartPlan,
  type SiteIntersection,
  type TgsEntry,
} from './prestart';
import {
  HEAVY_VEHICLE_TYPES,
  heavyTypeFor,
  longVehicleRoute,
  type HeavyVehicleType,
} from './heavy-vehicles';

// ── Sign Spacing ─────────────────────────────────────────────────────────────────────────

export interface SpacingRow {
  label: string;
  value: string;
  note: string;
  source: SpacingSource;
}

export function signSpacingApproaches(
  approachStart?: string | null,
  approachEnd?: string | null
): { heading: string; rows: SpacingRow[] }[] {
  const left = parseSpeed(approachStart);
  const right = parseSpeed(approachEnd);
  const approaches =
    left && right && left !== right
      ? [
          { speed: left, heading: `True Left approach – ${left} km/h` },
          { speed: right, heading: `True Right approach – ${right} km/h` },
        ]
      : left || right
        ? [{ speed: (left || right)!, heading: `Approach speed – ${left || right} km/h` }]
        : [];
  return approaches.map(({ speed, heading }) => {
    const s = siteSpacing(speed);
    const tcSpeed = Math.min(speed, 60);
    const rows: SpacingRow[] = [
      {
        label: 'Advance warning signs',
        value: `${s.advanceSign} m apart`,
        note: `First sign ${s.advanceSign} m from the hazard; a single sign goes at ${s.advanceSign * 2} m`,
        source: SOURCES.table22,
      },
      ...s.speedLimitSigns.map((r) => ({
        label: `Speed limit ${speed} → ${r.worksSpeed}`,
        value: `${r.l3} m`,
        note: [
          r.l1 ? `80 zone ${r.l1} m` : null,
          r.l2 ? `60 zone ${r.l2} m` : null,
          `${r.worksSpeed} sign ${r.l3} m before the hazard`,
        ]
          .filter(Boolean)
          .join(', then '),
        source: SOURCES.table6,
      })),
    ];
    if (s.speedLimitSigns.some((r) => reduceSpeedSignNeeded(speed, r.worksSpeed)))
      rows.push({
        label: 'REDUCE SPEED sign',
        value: `${s.reduceSpeed} m`,
        note: 'Before the lowest speed zone, when reducing by 30 km/h or more',
        source: SOURCES.table4,
      });
    rows.push(
      {
        label: 'Traffic control: PREPARE TO STOP',
        value: `${controlPointWarningSpacing(tcSpeed)} m`,
        note: `With the Traffic Controller sign, before STOP HERE${speed > 60 ? ' (at the 60 km/h required past a TC)' : ''}`,
        source: SOURCES.table10,
      },
      {
        label: 'End of queue: PREPARE TO STOP',
        value: `${s.endOfQueue} m`,
        note: 'Before the end of the queue (over 70 km/h, or short sight distance)',
        source: SOURCES.table12,
      }
    );
    return { heading, rows };
  });
}

export const SIGN_SPACING_NOTE =
  'Minimum distances for a typical site, from the posted speed. The TGS/TMP for the job takes precedence, and a risk assessment may change them. Within 200 m after a speed change, use the higher speed (AGTTM Part 3 Figure 2.2).';

// ── Pre-start choices and AI suggestion (kept on this phone) ─────────────────────────────

export interface PrestartSettings {
  crewPosition: CrewPosition;
  laneSituation: LaneSituation;
  tcSpacingM: number;
}

const SETTINGS_KEY = 'prestart_settings';
const DEFAULT_SETTINGS: PrestartSettings = {
  crewPosition: 'within-1.2',
  laneSituation: 'normal',
  tcSpacingM: 100,
};

export function readPrestartSettings(): PrestartSettings {
  try {
    const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null');
    return { ...DEFAULT_SETTINGS, ...(saved || {}) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function savePrestartSettings(s: PrestartSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    // storage unavailable
  }
}

export interface AiSuggestion {
  summary: string;
  suggestions: {
    id: string;
    title: string;
    page: number;
    implementation: string | null;
    role: string;
    reason: string;
  }[];
  cautions: string[];
  dropped: string[];
  model: string;
  costUsd: number;
}

/** Last AI suggestion, with the site and choices it was made for (this browser session) */
let lastAi: { key: string; data: AiSuggestion } | null = null;

export function aiKey(roadId: string, slk: number, input: PrestartInput): string {
  return JSON.stringify([
    roadId,
    slk,
    input.crewPosition,
    input.laneSituation,
    input.tcSpacingM,
    input.heavyType,
    input.vphBothDir,
  ]);
}
export function rememberAiSuggestion(key: string, data: AiSuggestion | null): void {
  lastAi = data ? { key, data } : null;
}
export function recallAiSuggestion(key: string): AiSuggestion | null {
  return lastAi && lastAi.key === key ? lastAi.data : null;
}

// ── Pre-start plan from the work zone data ───────────────────────────────────────────────

export function speedNumber(text: string | undefined | null): number | null {
  const m = String(text || '').match(/(\d{2,3})/);
  return m ? Number(m[1]) : null;
}

export function siteIntersections(roads: CrossRoad[], result: WorkZoneResult): SiteIntersection[] {
  return roads
    .filter((r) => r.name.toLowerCase() !== result.road_name.toLowerCase())
    .map((r) => ({
      name: r.name,
      slk: r.intersectionSlk ?? result.work_zone.start_slk + parseFloat(r.distance),
      roadType: r.roadType,
      crashes: r.crashes,
    }));
}

/** The same input the Pre-start card uses */
export function prestartInput(opts: {
  result: WorkZoneResult;
  traffic: TrafficData | null;
  userTrafficOverride: TrafficCountRecord | null;
  crossRoads: CrossRoad[];
  corridorIntersections: CrossRoad[];
  settings: PrestartSettings;
  heavyType: HeavyVehicleType;
}): PrestartInput {
  const { result, traffic, userTrafficOverride: ov } = opts;
  const route = longVehicleRoute(result.road_id, result.work_zone.start_slk);
  const site = ov ? null : describeCountSite(traffic);
  return {
    postedSpeed: speedNumber(result.speed_zones?.work_zone_start),
    lanes: result.pavement?.lanes ?? null,
    crewPosition: opts.settings.crewPosition,
    laneSituation: opts.settings.laneSituation,
    tcSpacingM: opts.settings.tcSpacingM,
    workAreaM: 50,
    vphBothDir: ov?.vph_combined ?? traffic?.peak_hour_volume ?? null,
    heavyPct: ov?.heavy_percentage ?? traffic?.heavy_vehicle_percent ?? null,
    intersectionsInSite: siteIntersections(opts.crossRoads, result),
    intersectionsInCorridor: siteIntersections(opts.corridorIntersections, result),
    countWarnings: site?.warnings || [],
    heavyType: opts.heavyType,
    longVehicleNote: route ? `🚛 ${route.note}` : null,
  };
}

export interface PrestartReport {
  settings: PrestartSettings;
  input: PrestartInput;
  plan: PrestartPlan;
  loadOutFor: string | null;
  loadList: { item: string; count: number }[] | null;
  ai: AiSuggestion | null;
}

export function buildPrestartReport(opts: {
  result: WorkZoneResult;
  traffic: TrafficData | null;
  userTrafficOverride: TrafficCountRecord | null;
  crossRoads: CrossRoad[];
  corridorIntersections: CrossRoad[];
  index: { category: string; entries: TgsEntry[] }[];
  frames: Record<string, { approachFrames: FrameSpec[] }>;
}): PrestartReport {
  const settings = readPrestartSettings();
  const heavyType = heavyTypeFor(opts.result.road_id, opts.result.work_zone.start_slk);
  const input = prestartInput({ ...opts, settings, heavyType });
  const plan = buildPrestartPlan(input, opts.index);
  const withFrames = plan.drawings.find((d) => opts.frames[d.id]?.approachFrames);
  const posted = input.postedSpeed;
  return {
    settings,
    input,
    plan,
    loadOutFor: withFrames?.id || null,
    loadList: withFrames
      ? loadOut(
          opts.frames[withFrames.id].approachFrames,
          posted,
          withFrames.id,
          posted ? String(posted) : 'Posted'
        )
      : null,
    ai: recallAiSuggestion(aiKey(opts.result.road_id, opts.result.work_zone.start_slk, input)),
  };
}

export function choiceLabels(r: PrestartReport): { label: string; value: string }[] {
  return [
    {
      label: 'Crew works',
      value: CREW_POSITIONS.find((c) => c.value === r.settings.crewPosition)?.label || '',
    },
    {
      label: 'Lanes',
      value: LANE_SITUATIONS.find((c) => c.value === r.settings.laneSituation)?.label || '',
    },
    {
      label: 'Heavy vehicles mostly',
      value: HEAVY_VEHICLE_TYPES.find((t) => t.value === r.input.heavyType)?.label || '',
    },
    { label: 'Distance between TCs', value: `${r.settings.tcSpacingM} m` },
  ];
}

// ── Text and HTML for the report ─────────────────────────────────────────────────────────

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function signSpacingText(
  approachStart?: string | null,
  approachEnd?: string | null
): string[] {
  const out: string[] = [];
  const approaches = signSpacingApproaches(approachStart, approachEnd);
  if (!approaches.length) return ['Posted speed unknown – distances not worked out'];
  for (const a of approaches) {
    out.push(a.heading.toUpperCase());
    for (const r of a.rows) {
      out.push(`  ${r.label}: ${r.value} (${r.source.label})`);
      out.push(`    ${r.note}`);
    }
    out.push('');
  }
  out.push(SIGN_SPACING_NOTE);
  return out;
}

export function signSpacingHtml(
  approachStart?: string | null,
  approachEnd?: string | null
): string {
  const approaches = signSpacingApproaches(approachStart, approachEnd);
  if (!approaches.length) return '<p>Posted speed unknown – distances not worked out.</p>';
  return (
    approaches
      .map(
        (a) => `<h3>${esc(a.heading)}</h3>
      <table><tr><th>Item</th><th>Distance</th><th>Detail</th><th>Source</th></tr>
      ${a.rows
        .map(
          (r) =>
            `<tr><td>${esc(r.label)}</td><td><strong>${esc(r.value)}</strong></td><td>${esc(r.note)}</td><td>${esc(r.source.label)}</td></tr>`
        )
        .join('')}</table>`
      )
      .join('') + `<p style="font-size: 10px; color: #6b7280;">${esc(SIGN_SPACING_NOTE)}</p>`
  );
}

export function prestartText(r: PrestartReport): string[] {
  const out: string[] = [];
  out.push('Choices made on the card (static day work, PTCDs, BWTM crew):');
  for (const c of choiceLabels(r)) out.push(`  ${c.label}: ${c.value}`);
  out.push('');
  out.push(`Worksite speed:   ${r.plan.worksiteSpeed}`);
  out.push('');
  out.push('Possible drawings (Wheatbelt TMP Rev 7):');
  if (!r.plan.drawings.length) out.push('  None fit – needs a site-specific TGS');
  for (const d of r.plan.drawings)
    out.push(
      `  • ${d.id} ${d.title}${d.implementation ? ` · ${d.implementation}` : ''} (TMP page ${d.page})`
    );
  if (r.plan.drawingNote) out.push(`  ${r.plan.drawingNote}`);
  if (r.plan.checks.length) {
    out.push('');
    out.push('Checks:');
    for (const c of r.plan.checks) out.push(`  ${c.ok ? '✅' : '❌'} ${c.text}`);
  }
  if (r.plan.prepareFor.length) {
    out.push('');
    out.push('Be prepared for:');
    for (const p of r.plan.prepareFor) out.push(`  ⚠️ ${p}`);
  }
  if (r.loadList && r.loadOutFor) {
    out.push('');
    out.push(
      `Load-out for ${r.loadOutFor}, both approaches (plus cones, bollards and taper devices):`
    );
    for (const l of r.loadList) out.push(`  ${l.item.padEnd(48)} × ${l.count}`);
  }
  out.push('');
  out.push('AI TGS suggestion:');
  if (!r.ai) out.push('  Not run for these choices');
  else {
    if (r.ai.summary) out.push(`  ${r.ai.summary}`);
    r.ai.suggestions.forEach((s, i) =>
      out.push(`  ${i + 1}. ${s.id} [${s.role}] ${s.title} – ${s.reason}`)
    );
    for (const c of r.ai.cautions) out.push(`  ⚠️ ${c}`);
    out.push(
      `  (${r.ai.model}, about US$${r.ai.costUsd.toFixed(3)} – check the drawing before using it)`
    );
  }
  out.push('');
  out.push(
    'A planning aid from the TMP and Main Roads data – the approved TGS and the site on the day decide.'
  );
  return out;
}

export function prestartHtml(r: PrestartReport): string {
  const choices = choiceLabels(r)
    .map(
      (c) =>
        `<div class="stat"><div class="stat-label">${esc(c.label)}</div><div class="stat-value" style="font-size: 13px;">${esc(c.value)}</div></div>`
    )
    .join('');
  const drawings = r.plan.drawings.length
    ? `<ul>${r.plan.drawings
        .map(
          (d) =>
            `<li><strong>${esc(d.id)}</strong> ${esc(d.title)}${d.implementation ? ` · <em>${esc(d.implementation)}</em>` : ''} (TMP page ${d.page})</li>`
        )
        .join('')}</ul>`
    : '<p style="color: #b45309;">No drawing in the TMP fits – needs a site-specific TGS.</p>';
  const checks = r.plan.checks
    .map(
      (c) =>
        `<li style="color: ${c.ok ? '#15803d' : '#b91c1c'};">${c.ok ? '✅' : '❌'} ${esc(c.text)}</li>`
    )
    .join('');
  const prep = r.plan.prepareFor
    .map((p) => `<li style="color: #b45309;">⚠️ ${esc(p)}</li>`)
    .join('');
  const load =
    r.loadList && r.loadOutFor
      ? `<h3>Load-out for ${esc(r.loadOutFor)}, both approaches</h3><table><tr><th>Item</th><th>Qty</th></tr>${r.loadList
          .map((l) => `<tr><td>${esc(l.item)}</td><td>× ${l.count}</td></tr>`)
          .join(
            ''
          )}</table><p style="font-size: 10px; color: #6b7280;">Plus cones, bollards and taper devices per the drawing.</p>`
      : '';
  const ai = r.ai
    ? `<h3>🤖 AI TGS suggestion</h3>${r.ai.summary ? `<p>${esc(r.ai.summary)}</p>` : ''}<ol>${r.ai.suggestions
        .map(
          (s) =>
            `<li><strong>${esc(s.id)}</strong> [${esc(s.role)}] ${esc(s.title)}<br/><span style="font-size: 11px;">${esc(s.reason)}</span></li>`
        )
        .join(
          ''
        )}</ol>${r.ai.cautions.map((c) => `<p style="color: #b45309; font-size: 11px;">⚠️ ${esc(c)}</p>`).join('')}<p style="font-size: 10px; color: #6b7280;">${esc(r.ai.model)}, about US$${r.ai.costUsd.toFixed(3)} – check the drawing before using it.</p>`
    : '<h3>🤖 AI TGS suggestion</h3><p style="font-size: 11px; color: #6b7280;">Not run for these choices.</p>';
  return `<p style="font-size: 11px; color: #6b7280;">Static day work, PTCDs, BWTM crew – choices made on the card:</p>
    <div class="grid">${choices}</div>
    <div class="grid" style="margin-top: 8px;"><div class="stat"><div class="stat-label">Worksite speed</div><div class="stat-value">${esc(r.plan.worksiteSpeed)}</div></div></div>
    <h3>Possible drawings (Wheatbelt TMP Rev 7)</h3>${drawings}${r.plan.drawingNote ? `<p style="font-size: 11px;">${esc(r.plan.drawingNote)}</p>` : ''}
    ${checks ? `<h3>Checks</h3><ul>${checks}</ul>` : ''}
    ${prep ? `<h3>Be prepared for</h3><ul>${prep}</ul>` : ''}
    ${load}
    ${ai}
    <p style="font-size: 10px; color: #6b7280;">A planning aid from the TMP and Main Roads data – the approved TGS and the site on the day decide.</p>`;
}

// ── Intersections ────────────────────────────────────────────────────────────────────────

export function intersectionLists(
  result: WorkZoneResult,
  crossRoads: CrossRoad[],
  corridor: CrossRoad[]
) {
  const inSite = siteIntersections(crossRoads, result);
  const inCorridor = siteIntersections(corridor, result).filter(
    (c) => !inSite.some((s) => s.name === c.name && Math.abs(s.slk - c.slk) < 0.05)
  );
  return { inSite, inCorridor };
}

const crashText = (c?: string) => (c && c !== 'No Crashes' ? ` – ${c}` : '');

export function intersectionsText(
  result: WorkZoneResult,
  crossRoads: CrossRoad[],
  corridor: CrossRoad[]
): string[] {
  const { inSite, inCorridor } = intersectionLists(result, crossRoads, corridor);
  const out = ['Between the TCs (±100 m):'];
  if (!inSite.length) out.push('  None found');
  for (const i of inSite)
    out.push(
      `  • SLK ${i.slk.toFixed(2)}: ${i.name}${i.roadType ? ` (${i.roadType})` : ''}${crashText(i.crashes)}`
    );
  out.push('Within the signage corridor (±700 m):');
  if (!inCorridor.length) out.push('  None found');
  for (const i of inCorridor)
    out.push(
      `  • SLK ${i.slk.toFixed(2)}: ${i.name}${i.roadType ? ` (${i.roadType})` : ''}${crashText(i.crashes)}`
    );
  return out;
}

export function intersectionsHtml(
  result: WorkZoneResult,
  crossRoads: CrossRoad[],
  corridor: CrossRoad[]
): string {
  const { inSite, inCorridor } = intersectionLists(result, crossRoads, corridor);
  const table = (list: SiteIntersection[]) =>
    list.length
      ? `<table><tr><th>SLK</th><th>Road</th><th>Type</th><th>Crashes</th></tr>${list
          .map(
            (i) =>
              `<tr><td>${i.slk.toFixed(2)}</td><td>${esc(i.name)}</td><td>${esc(i.roadType || '')}</td><td>${esc(i.crashes || '')}</td></tr>`
          )
          .join('')}</table>`
      : '<p style="color: #6b7280;">None found</p>';
  return `<h3>Between the TCs (±100 m)</h3>${table(inSite)}<h3>Within the signage corridor (±700 m)</h3>${table(inCorridor)}`;
}

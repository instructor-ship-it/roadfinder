/**
 * Pre-start plan: what a crew needs to know before leaving the depot for a static,
 * daytime reversible-flow (stop/slow with PTCDs) or works-off-road job, from what the app
 * already knows about the location plus where the crew will work.
 *
 * Sources: Wheatbelt TMP Rev 7 TGS register (tgs-index.json), RF-046/047 frames
 * (MMS_Frame_Layouts.json), MRWA CoP Table 15 (getShuttleFlowLength), max-hold-time.ts.
 * The crew holds BWTM: Independent Works Crew, TMI with BWTM and TMI with 3 Months
 * Experience drawings may be selected; Additional Planning & Approvals may not.
 */

import { getShuttleFlowLength } from './traffic-calculations';
import { calculateMaxHoldTime, PREPARE_TO_STOP_DISTANCE_M } from './max-hold-time';
import { HEAVY_VEHICLE_TYPES, type HeavyVehicleType } from './heavy-vehicles';

export type CrewPosition = 'within-1.2' | '1.2-3.0' | 'over-3.0';
export type LaneSituation = 'normal' | 'in-overtaking' | 'opposite-overtaking';

export const CREW_POSITIONS: { value: CrewPosition; label: string }[] = [
  { value: 'within-1.2', label: 'Within 1.2 m of traffic (near centre line)' },
  { value: '1.2-3.0', label: '1.2 – 3.0 m from traffic (near fog line)' },
  { value: 'over-3.0', label: 'More than 3.0 m (off road)' },
];
export const LANE_SITUATIONS: { value: LaneSituation; label: string }[] = [
  { value: 'normal', label: 'Normal two-way road' },
  { value: 'in-overtaking', label: 'In the overtaking lane' },
  { value: 'opposite-overtaking', label: 'Opposite the overtaking lane' },
];

/** Drawings this crew may select (TMP Rev 7 section 7.1) */
export const ALLOWED_IMPLEMENTATION = [
  'Independent Works Crew',
  'TMI with BWTM',
  'TMI with 3 Months Experience',
];

export interface TgsEntry {
  id: string;
  title: string;
  page: number;
  postedSpeed?: string;
  tempSpeed?: string;
  implementation?: string;
}

export interface FrameSpec {
  id: string;
  plate1: string | null;
  plate2: string | null;
  plate3: string | null;
  frameType: string;
  note?: string;
  reverseSide?: { plate1: string; plate2: string; plate3: string };
}

export interface SiteIntersection {
  name: string;
  slk: number;
  roadType?: string;
  crashes?: string;
}

export interface PrestartInput {
  postedSpeed: number | null;
  lanes: number | null;
  crewPosition: CrewPosition;
  laneSituation: LaneSituation;
  tcSpacingM: number;
  workAreaM: number;
  /** Peak hour, both directions (on-site count if there is one) */
  vphBothDir: number | null;
  heavyPct: number | null;
  /** Intersections between the TCs and within the ±700 m signage corridor */
  intersectionsInSite: SiteIntersection[];
  intersectionsInCorridor: SiteIntersection[];
  /** Count site warnings from describeCountSite */
  countWarnings: string[];
  /** Main heavy vehicle type on this road (queue length, CoP Table 11) */
  heavyType?: HeavyVehicleType;
  /** Known long-vehicle route note, e.g. the H006 triples trial */
  longVehicleNote?: string | null;
}

export interface PrestartPlan {
  worksiteSpeed: string;
  drawings: TgsEntry[];
  drawingNote: string | null;
  checks: { ok: boolean; text: string }[];
  prepareFor: string[];
}

/** "50-110km/h" / "≤60km/h" / "70-110km/h" → does the posted speed fall in it? */
export function postedSpeedFits(range: string | undefined, speed: number | null): boolean {
  if (!range || speed === null) return true;
  const r = range.replace(/\s/g, '');
  const le = r.match(/^[≤<]=?(\d+)/);
  if (le) return speed <= Number(le[1]);
  const span = r.match(/^(\d+)-(\d+)/);
  if (span) return speed >= Number(span[1]) && speed <= Number(span[2]);
  const one = r.match(/^(\d+)/);
  return one ? speed === Number(one[1]) : true;
}

const PROXIMITY: Record<CrewPosition, RegExp> = {
  'within-1.2': /within 1\.2m/i,
  '1.2-3.0': /between 1\.2m (?:and|to) 3\.0m/i,
  'over-3.0': /greater than 3\.0m/i,
};

export function worksiteSpeed(position: CrewPosition, posted: number | null): string {
  if (position === 'within-1.2') return '40 km/h';
  if (position === '1.2-3.0') return '60 km/h';
  if (posted !== null && posted >= 90) return '80 km/h';
  return 'As posted';
}

/** Candidate drawings from the TMP register for this site */
export function candidateDrawings(
  index: { category: string; entries: TgsEntry[] }[],
  input: Pick<
    PrestartInput,
    'postedSpeed' | 'lanes' | 'crewPosition' | 'laneSituation' | 'intersectionsInSite'
  >
): { drawings: TgsEntry[]; note: string | null } {
  const all = index.flatMap((c) => c.entries);
  const allowed = (e: TgsEntry) =>
    !e.implementation || ALLOWED_IMPLEMENTATION.includes(e.implementation);
  const fits = (e: TgsEntry) => allowed(e) && postedSpeedFits(e.postedSpeed, input.postedSpeed);
  const near = PROXIMITY[input.crewPosition];

  if (input.crewPosition === 'over-3.0') {
    const dual = (input.lanes ?? 2) >= 4;
    const wanted = dual ? /^Dual lane road works off road/i : /^Single lane road works off road –/i;
    const picks = all.filter(
      (e) => e.id.startsWith('WR-') && wanted.test(e.title) && fits(e) && !/truck/i.test(e.title)
    );
    return {
      drawings: picks,
      note: picks.length ? null : 'No works-off-road drawing in the TMP fits this posted speed.',
    };
  }

  const rf = all.filter((e) => e.id.startsWith('RF-') && near.test(e.title) && fits(e));
  if (input.laneSituation !== 'normal') {
    const ot = rf.filter((e) => /overtaking lane/i.test(e.title));
    return {
      drawings: ot,
      note:
        'Overtaking lane drawings differ by where the work is (in the overtaking lane, at its end, ' +
        'one-direction dual lane): open them to choose.',
    };
  }
  const single = rf.filter((e) => /^Single lane road reversible flow/i.test(e.title));
  const withIntersections = input.intersectionsInSite.some(
    (i) => !/\b(START|END) DUAL\b/i.test(i.name)
  )
    ? rf.filter((e) => /intersection reversible flow/i.test(e.title))
    : [];
  return {
    drawings: [...single, ...withIntersections],
    note: withIntersections.length
      ? 'Intersection between the TCs: the 3-way/4-way intersection drawings are listed too.'
      : null,
  };
}

/** Plates and frames to load for one drawing's approach frames, both approaches */
export function loadOut(
  frames: FrameSpec[],
  posted: number | null,
  drawingId: string,
  postedLabel: string
): { item: string; count: number }[] {
  const used = frames.filter((f) => {
    if (f.plate1 === '80') return posted === null || posted >= 100;
    if (drawingId === 'RF-046' && f.plate1 === '60') return posted === null || posted >= 80;
    return true;
  });
  const counts = new Map<string, number>();
  const add = (k: string, n = 2) => counts.set(k, (counts.get(k) || 0) + n);
  for (const f of used) {
    add(`${f.frameType[0].toUpperCase()}${f.frameType.slice(1)} frame`);
    for (const p of [f.plate1, f.plate2, f.plate3]) {
      if (!p) continue;
      add(
        /^\d+$/.test(p)
          ? `${p} speed sign`
          : p === 'SYMBOLIC CONTROL DEVICE'
            ? 'PTCD symbolic plate'
            : p
      );
    }
    if (f.note && /blank yellow/i.test(f.note)) add('Blank yellow panel');
    if (f.reverseSide) {
      add('END ROAD WORK');
      add('DRIVE SAFELY');
      add(`${postedLabel} speed sign (departure, or END xx on default speed roads)`);
    }
  }
  add('PTCD (portable traffic control device)');
  return [...counts.entries()].map(([item, count]) => ({ item, count }));
}

export function buildPrestartPlan(
  input: PrestartInput,
  index: { category: string; entries: TgsEntry[] }[]
): PrestartPlan {
  const { drawings, note } = candidateDrawings(index, input);
  const checks: { ok: boolean; text: string }[] = [];
  const prepareFor: string[] = [];

  if (input.vphBothDir) {
    const max = getShuttleFlowLength(input.vphBothDir);
    const maxM = parseInt(max.length, 10);
    checks.push({
      ok: input.tcSpacingM <= maxM,
      text:
        `${input.tcSpacingM} m between TCs – maximum ${max.length} at ${input.vphBothDir} vehicles/hour ` +
        `(CoP Table 15)` +
        (max.risk ? ' – this row exceeds AGTTM: risk assessment needed' : ''),
    });
    const heavyType = input.heavyType || 'truck';
    const heavyLabel = HEAVY_VEHICLE_TYPES.find((t) => t.value === heavyType)?.label || 'trucks';
    const hold = calculateMaxHoldTime(
      Math.round(input.vphBothDir / 2),
      input.heavyPct || 0,
      heavyType
    );
    if (hold) {
      checks.push({
        ok: hold.maxHoldTimeMinutes >= 2,
        text:
          `Maximum hold about ${hold.maxHoldTimeMinutes} min before the queue reaches PREPARE TO STOP ` +
          `(${PREPARE_TO_STOP_DISTANCE_M} m); queue grows about ${hold.queueGrowthRate} m/min ` +
          `(heavy vehicles counted as ${heavyLabel.toLowerCase()}, CoP Table 11)`,
      });
      if (hold.maxHoldTimeMinutes < 2)
        prepareFor.push(
          'Queues will pass PREPARE TO STOP within 2 minutes – take end of queue signs (RF-022/023) and keep holds short'
        );
    }
  } else {
    prepareFor.push('No traffic volume – do an on-site count before setting hold times');
  }

  if (input.longVehicleNote) prepareFor.push(input.longVehicleNote);
  if (input.heavyType === 'triple' || input.heavyType === 'quad') {
    const len = input.heavyType === 'triple' ? 53.5 : 60;
    prepareFor.push(
      `${len} m combinations: each takes about ${len + 3} m of queue; allow longer clearing time through the single lane and check turning room at intersections and accesses`
    );
  }
  if (input.postedSpeed !== null && input.postedSpeed >= 80)
    prepareFor.push(
      `Posted ${input.postedSpeed} km/h: end of queue protection must be implemented (RF-022, 023, 044)`
    );
  if (input.crewPosition === 'within-1.2' && input.tcSpacingM + 100 > 500)
    prepareFor.push(
      '40 km/h zone may exceed its 500 m maximum – shorten the site or step the speed'
    );
  // Start/end of a dual carriageway (Main Roads node names "… - START DUAL" / "… - END DUAL")
  const layoutChanges = input.intersectionsInCorridor.filter((i) =>
    /\b(START|END) DUAL\b/i.test(i.name)
  );
  for (const c of layoutChanges)
    prepareFor.push(
      `Road ${/START/i.test(c.name) ? 'becomes dual carriageway' : 'returns to single carriageway'} at SLK ${c.slk.toFixed(2)} – the layout and drawing may change there`
    );
  const isJunction = (i: SiteIntersection) => !/\b(START|END) DUAL\b/i.test(i.name);
  // Recorded crashes at intersections near the site
  for (const i of input.intersectionsInCorridor.filter(isJunction))
    if (i.crashes && /casualty|fatal|serious/i.test(i.crashes))
      prepareFor.push(`${i.crashes} recorded at ${i.name} (SLK ${i.slk.toFixed(2)})`);
  for (const i of input.intersectionsInSite.filter(isJunction))
    prepareFor.push(
      `Intersection between the TCs: ${i.name}${i.roadType ? ` (${i.roadType})` : ''} at SLK ${i.slk.toFixed(2)} – side road signs and control (IS-003/IS-004)`
    );
  const corridorOnly = input.intersectionsInCorridor.filter(
    (c) => isJunction(c) && !input.intersectionsInSite.some((s) => s.name === c.name)
  );
  for (const i of corridorOnly)
    prepareFor.push(
      `Intersection within the signage corridor: ${i.name} at SLK ${i.slk.toFixed(2)} – check sign positions around it`
    );
  if (input.lanes !== null && input.lanes === 3 && input.laneSituation === 'normal')
    prepareFor.push('3 lanes recorded here – check for an overtaking lane');
  prepareFor.push(...input.countWarnings);

  return {
    worksiteSpeed: worksiteSpeed(input.crewPosition, input.postedSpeed),
    drawings,
    drawingNote: note,
    checks,
    prepareFor,
  };
}

/** Plain-text site facts for the AI TGS suggestion (POST /api/ai/suggest-tgs) */
export function siteFactsForAi(f: {
  road: string;
  startSlk: number;
  endSlk: number;
  carriageway?: string;
  input: PrestartInput;
  countText?: string | null;
  onSiteCount?: boolean;
  ruleDrawings: string[];
}): string {
  const i = f.input;
  const label = <T extends string>(list: { value: T; label: string }[], v: T) =>
    list.find((o) => o.value === v)?.label || v;
  const lines = [
    `Road: ${f.road}, SLK ${f.startSlk.toFixed(3)}${f.endSlk !== f.startSlk ? ` to ${f.endSlk.toFixed(3)}` : ''}`,
    `Posted speed: ${i.postedSpeed ?? 'unknown'} km/h`,
    `Lanes: ${i.lanes ?? 'unknown'}${f.carriageway ? `, carriageway ${f.carriageway}` : ''}`,
    `Crew works: ${label(CREW_POSITIONS, i.crewPosition)}`,
    `Lane situation: ${label(LANE_SITUATIONS, i.laneSituation)}`,
    `Distance between TCs: ${i.tcSpacingM} m; work area about ${i.workAreaM} m`,
    `Heavy vehicles mostly: ${HEAVY_VEHICLE_TYPES.find((t) => t.value === (i.heavyType || 'truck'))?.label}${i.longVehicleNote ? ` – ${i.longVehicleNote}` : ''}`,
    i.vphBothDir
      ? `Traffic: ${i.vphBothDir} vehicles/hour both directions, ${i.heavyPct ?? '?'}% heavy (${f.onSiteCount ? 'on-site count' : `MRWA count${f.countText ? `: ${f.countText}` : ''}`})`
      : 'Traffic: unknown',
    i.intersectionsInSite.length
      ? `Between the TCs: ${i.intersectionsInSite.map((x) => `${x.name} (${x.roadType || 'road'}) SLK ${x.slk.toFixed(2)}`).join('; ')}`
      : 'Between the TCs: no intersections recorded',
    i.intersectionsInCorridor.length
      ? `Within ±700 m: ${i.intersectionsInCorridor.map((x) => `${x.name} SLK ${x.slk.toFixed(2)}${x.crashes && x.crashes !== 'No Crashes' ? ` (${x.crashes})` : ''}`).join('; ')}`
      : 'Within ±700 m: no intersections recorded',
    `Drawings the app's rules already matched: ${f.ruleDrawings.join(', ') || 'none'}`,
  ];
  if (i.countWarnings.length) lines.push(`Data warnings: ${i.countWarnings.join('; ')}`);
  return lines.join('\n');
}

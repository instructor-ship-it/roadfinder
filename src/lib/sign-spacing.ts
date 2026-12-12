/**
 * Sign spacing distances for a site, from the standards in the app's library.
 *
 * Every value below was read from the document page named in its `source` (checked against
 * the page images, December 2026). On WA roads the Main Roads Code of Practice comes first;
 * AGTTM Part 3 Table 2.2 is what the Code of Practice refers to for advance warning signs, and
 * the November 2025 AGTTM update keeps the same values. Tests in
 * src/lib/__tests__/sign-spacing.test.ts pin every row – change them only after re-reading the
 * document.
 */

export interface SpacingSource {
  /** Library document id (for the "open the page" link) */
  docId: string;
  /** PDF page in the app's viewer */
  page: number;
  /** How the document labels it, e.g. "MRWA CoP Table 10" */
  label: string;
}

const COP = 'mrwa-cop-2025';
const AGTTM3 = 'agttm-part-3';

export const SOURCES = {
  table22: { docId: AGTTM3, page: 20, label: 'AGTTM Part 3 Table 2.2' },
  table4: { docId: COP, page: 45, label: 'MRWA CoP Table 4' },
  table6: { docId: COP, page: 61, label: 'MRWA CoP Table 6' },
  table10: { docId: COP, page: 66, label: 'MRWA CoP Table 10' },
  table12: { docId: COP, page: 68, label: 'MRWA CoP Table 12' },
} satisfies Record<string, SpacingSource>;

/** "110km/h", "60 km/h", 80 → 110 / 60 / 80; anything else → null */
export function parseSpeed(value: string | number | null | undefined): number | null {
  if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? value : null;
  const m = String(value ?? '').match(/(\d{2,3})/);
  return m ? parseInt(m[1], 10) : null;
}

/** AGTTM Part 3 Table 2.2 – sign spacing: ≤55 → 15 m, 56–65 → 45 m, ≥66 → equal to the speed */
export function advanceSignSpacing(speed: number): number {
  if (speed <= 55) return 15;
  if (speed <= 65) return 45;
  return speed;
}

/**
 * MRWA CoP Table 4 – REDUCE SPEED sign spacing, by the speed of traffic 200 m before the sign:
 * 60 or less → 25 m; 70–110 → half the traffic speed. The sign is used where the posted
 * speed is over 60 km/h and the speed is being reduced by 30 km/h or more (section 6.1.2).
 */
export function reduceSpeedSignSpacing(speed: number): number {
  return speed <= 60 ? 25 : speed / 2;
}

/** Whether section 6.1.2 calls for a REDUCE SPEED sign */
export function reduceSpeedSignNeeded(postedSpeed: number, worksSpeed: number): boolean {
  return postedSpeed > 60 && postedSpeed - worksSpeed >= 30;
}

/**
 * MRWA CoP Table 10 – PREPARE TO STOP and Traffic Controller (symbolic) / Signals Ahead /
 * Boom Barrier sign, in advance of the STOP HERE sign: 50 or less → 30 m, 60 → 45 m,
 * 70 or more → equal to the speed.
 */
export function controlPointWarningSpacing(speed: number): number {
  if (speed <= 50) return 30;
  if (speed <= 60) return 45;
  return speed;
}

/**
 * MRWA CoP Table 12 – end of queue: PREPARE TO STOP sign in advance of the end of the queue
 * (when the posted speed is over 70 km/h, or sight distance to the end of the queue is short):
 * 50 or less → 30 m, 60 → 90 m, 70 or more → twice the speed.
 */
export function endOfQueueSpacing(speed: number): number {
  if (speed <= 50) return 30;
  if (speed <= 60) return 90;
  return speed * 2;
}

/** One row of MRWA CoP Table 6 – placement of temporary speed limit signs */
export interface SpeedLimitPlacement {
  approachSpeed: number;
  worksSpeed: number;
  /** 80 km/h speed buffer required */
  buffer80: boolean;
  /** L1: length of the 80 km/h buffer (m), if used */
  l1: number | null;
  /** L2: length of the 60 km/h buffer (m), if used */
  l2: number | null;
  /** L3: from the works-area speed limit sign to the hazard (m) */
  l3: number;
}

const T6: [number, number, boolean, number | null, number | null, number][] = [
  [110, 80, false, null, null, 220],
  [110, 60, true, 300, null, 160],
  [110, 40, true, 300, 200, 90],
  [100, 80, false, null, null, 200],
  [100, 60, true, 300, null, 160],
  [100, 40, true, 300, 200, 90],
  [90, 80, false, null, null, 180],
  [90, 60, false, null, null, 180],
  [90, 40, false, null, 200, 90],
  [80, 60, false, null, null, 160],
  [80, 40, false, null, 200, 90],
  [70, 60, false, null, null, 70],
  [70, 40, false, null, null, 70],
  [60, 40, false, null, null, 45],
];

export const TABLE_6: SpeedLimitPlacement[] = T6.map(
  ([approachSpeed, worksSpeed, buffer80, l1, l2, l3]) => ({
    approachSpeed,
    worksSpeed,
    buffer80,
    l1,
    l2,
    l3,
  })
);

/** Table 6 rows for an approach speed (empty if the table has none) */
export function speedLimitPlacements(approachSpeed: number): SpeedLimitPlacement[] {
  return TABLE_6.filter((r) => r.approachSpeed === approachSpeed);
}

export interface SiteSpacing {
  speed: number;
  advanceSign: number;
  reduceSpeed: number;
  controlPoint: number;
  endOfQueue: number;
  speedLimitSigns: SpeedLimitPlacement[];
}

/** All the distances for one approach speed */
export function siteSpacing(speed: number): SiteSpacing {
  return {
    speed,
    advanceSign: advanceSignSpacing(speed),
    reduceSpeed: reduceSpeedSignSpacing(speed),
    controlPoint: controlPointWarningSpacing(speed),
    endOfQueue: endOfQueueSpacing(speed),
    speedLimitSigns: speedLimitPlacements(speed),
  };
}

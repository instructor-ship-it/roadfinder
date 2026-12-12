/**
 * Traffic Calculation Utilities
 *
 * Shared functions for shuttle flow length, lane capacity, and reduction factors.
 * Based on AGTTM Part 2 Tables 3.1 & 3.5 and MRWA COP Table 15.
 *
 * Canonical source — used by TrafficSection.tsx and page.tsx.
 */

/**
 * Get shuttle flow length and risk flag based on VPH (both directions).
 * Based on AGTTM Part 2, Table 3.5 & MRWA COP Table 15.
 *
 * @param vph - Combined VPH for both directions
 * @returns Object with length string and risk flag
 */
export function getShuttleFlowLength(vph: number): { length: string; risk: boolean } {
  if (vph >= 701) return { length: '70m', risk: false };
  if (vph >= 601) return { length: '100m', risk: false };
  if (vph >= 501) return { length: '150m', risk: false };
  if (vph >= 401) return { length: '250m', risk: false };
  if (vph >= 351) return { length: '400m', risk: false };
  if (vph >= 301) return { length: '600m', risk: false }; // AGTTM Table 3.5: ≤300 VPH → 800m
  if (vph >= 251) return { length: '800m', risk: false };
  if (vph >= 201) return { length: '1200m', risk: true }; // MRWA COP Table 15: exceeds AGTTM
  if (vph >= 151) return { length: '1600m', risk: true }; // MRWA COP Table 15: exceeds AGTTM
  return { length: '2200m', risk: true }; // MRWA COP Table 15: exceeds AGTTM
}

/**
 * Get required lane count based on VPH (one direction, near intersection).
 * Based on AGTTM Part 2, Table 3.1.
 *
 * @param vph - VPH for one direction
 * @returns Lane count string
 */
export function getLaneCapacity(vph: number): string {
  if (vph <= 1000) return '1 lane';
  if (vph <= 2000) return '2 lanes';
  if (vph <= 3000) return '3 lanes';
  return '4+ lanes';
}

/**
 * Heavy vehicle adjustment for LANE CAPACITY (MRWA CoP 6.11 / AGTTM).
 *
 * CoP 6.11: the allowable volumes in the lane table are "reduced by 20% if the volume of heavy
 * vehicles exceeds 10% and the road is downward, level or easy upgrade" (40% on a sustained
 * upgrade > 5%). So the LIMIT goes down – the traffic is not reduced. Comparing traffic ÷ 0.8
 * with the normal limit is the same check. (Before Dec 2026 the app multiplied the traffic by
 * 0.8, which made busy roads with many trucks look lighter.)
 *
 * The shuttle flow table (CoP Table 15) has no heavy vehicle adjustment – use the actual volume.
 *
 * @returns 0.8 when heavy vehicles exceed 10%, else 1 (the factor applied to the LIMIT)
 */
export function getHeavyVehicleReductionFactor(heavyVehiclePercent: number): number {
  return heavyVehiclePercent > 10 ? 0.8 : 1;
}

/** Traffic to compare with the normal lane limits: vph ÷ 0.8 when heavy vehicles exceed 10% */
export function heavyAdjustedVphForLanes(vph: number, heavyVehiclePercent: number): number {
  return Math.round(vph / getHeavyVehicleReductionFactor(heavyVehiclePercent));
}

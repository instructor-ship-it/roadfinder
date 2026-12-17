/**
 * Main Roads "default" speed zones.
 *
 * Where no speed sign applies, Main Roads' speed zone layer says
 * "50km/h applies in built up areas or 110km/h outside built up areas".
 * Reading the first number made most rural local roads 50 km/h. Such zones are
 * flagged is_default, and correctDefaultZones() works out which applies from the
 * signed zones either side. With nothing to go on it uses 110 – the higher speed,
 * so the plan has more signs rather than fewer – and the app says "default zone –
 * check signs" wherever it shows a default zone's speed.
 *
 * Used by the data download (scripts/correct-default-speed-zones.ts), the server
 * (/api/roads) and the phone (offline-db/speed-zones.ts). No browser or Node APIs.
 */
import type { SpeedZoneData } from './offline-db/types';

export const DEFAULT_ZONE_NOTE = 'default zone – check signs';

/** Shown under the Speed Zone Layout when any zone in view is a default zone */
export const DEFAULT_ZONES_IN_VIEW =
  'Some zones here are Main Roads default zones (50 km/h in built-up areas, 110 km/h outside): the app worked out which applies from the signed zones nearby, or used 110 – check the signs on site.';

/**
 * Correct default speed zones based on adjacent zones
 * Default zones have text like "50km/h applies in built up areas or 110km/h outside built up areas"
 * Logic:
 *   - If adjacent zones are ≤80 km/h → built-up area → 50 km/h
 *   - If adjacent zones are ≥90 km/h → rural area → 110 km/h
 *   - Validate: no more than 30 km/h speed drop in one step (Australian standard)
 */
export function correctDefaultZones<T extends SpeedZoneData>(zones: T[]): T[] {
  // Group zones by road for adjacency analysis
  const byRoad = new Map<string, T[]>();
  for (const zone of zones) {
    if (!byRoad.has(zone.road_id)) {
      byRoad.set(zone.road_id, []);
    }
    byRoad.get(zone.road_id)!.push(zone);
  }

  // Sort each road's zones by SLK
  for (const [_, roadZones] of byRoad) {
    roadZones.sort((a, b) => a.start_slk - b.start_slk);
  }

  const corrected: T[] = [];

  for (const zone of zones) {
    // Only correct default zones
    if (!zone.is_default) {
      corrected.push(zone);
      continue;
    }

    const roadZones = byRoad.get(zone.road_id) || [];

    // Find adjacent zones (overlapping or nearby SLK ranges)
    const adjacentZones = roadZones.filter(
      (z) =>
        z.road_id === zone.road_id &&
        z.carriageway === zone.carriageway &&
        !z.is_default && // Only use non-default zones for context
        // Zone starts within or adjacent to this zone
        ((z.start_slk >= zone.start_slk - 1 && z.start_slk <= zone.end_slk + 1) ||
          // Zone ends within or adjacent to this zone
          (z.end_slk >= zone.start_slk - 1 && z.end_slk <= zone.end_slk + 1) ||
          // Zone encompasses this zone
          (z.start_slk <= zone.start_slk && z.end_slk >= zone.end_slk))
    );

    if (adjacentZones.length === 0) {
      // No adjacent zones to determine context - keep as 110
      corrected.push({
        ...zone,
        speed_limit: 110,
        correction_note: 'No adjacent zones found - using rural default',
      });
      continue;
    }

    // Count low-speed vs high-speed adjacent zones
    const lowSpeedAdjacents = adjacentZones.filter((z) => {
      const speed = typeof z.speed_limit === 'number' ? z.speed_limit : 110;
      return speed <= 80;
    });
    const highSpeedAdjacents = adjacentZones.filter((z) => {
      const speed = typeof z.speed_limit === 'number' ? z.speed_limit : 110;
      return speed >= 90;
    });

    const avgAdjacentSpeed =
      adjacentZones.reduce((sum, z) => {
        const speed = typeof z.speed_limit === 'number' ? z.speed_limit : 110;
        return sum + speed;
      }, 0) / adjacentZones.length;

    // Determine correct speed
    let correctedSpeed = 110;
    let reason = '';

    if (lowSpeedAdjacents.length > highSpeedAdjacents.length) {
      correctedSpeed = 50;
      reason = `Built-up area: ${lowSpeedAdjacents.length} low-speed (≤80) vs ${highSpeedAdjacents.length} high-speed (≥90) adjacent zones`;
    } else if (highSpeedAdjacents.length > lowSpeedAdjacents.length) {
      correctedSpeed = 110;
      reason = `Rural area: ${highSpeedAdjacents.length} high-speed (≥90) vs ${lowSpeedAdjacents.length} low-speed (≤80) adjacent zones`;
    } else if (avgAdjacentSpeed <= 80) {
      correctedSpeed = 50;
      reason = `Built-up area: avg adjacent speed ${Math.round(avgAdjacentSpeed)} km/h`;
    } else {
      correctedSpeed = 110;
      reason = `Rural area: avg adjacent speed ${Math.round(avgAdjacentSpeed)} km/h`;
    }

    // Validate speed transition (max 30 km/h drop)
    // Check if setting this to 50 would cause an invalid transition
    const prevZone = roadZones.find(
      (z) =>
        z.carriageway === zone.carriageway &&
        z.end_slk <= zone.start_slk + 0.1 &&
        z.end_slk >= zone.start_slk - 0.1
    );
    const nextZone = roadZones.find(
      (z) =>
        z.carriageway === zone.carriageway &&
        z.start_slk <= zone.end_slk + 0.1 &&
        z.start_slk >= zone.end_slk - 0.1
    );

    if (correctedSpeed === 50) {
      // Check if previous zone is high speed (would cause >30 km/h drop)
      const prevSpeed = prevZone?.speed_limit;
      if (prevSpeed && typeof prevSpeed === 'number' && prevSpeed >= 90) {
        // Invalid transition: 90→50 would be 40 km/h drop
        correctedSpeed = 110;
        reason = `Override: prevented invalid ${prevSpeed}→50 transition (max 30 km/h drop)`;
      }
    }

    corrected.push({
      ...zone,
      speed_limit: correctedSpeed,
      speed_corrected: true,
      correction_reason: reason,
      correction_confidence: adjacentZones.length >= 2 ? 'high' : 'medium',
    });
  }

  return corrected;
}

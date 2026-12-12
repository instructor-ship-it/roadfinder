/**
 * One-line description of a work zone for "Ask about this site": the details the AI Q&A needs
 * to pick the right figures from the standards (road, SLKs, road type, carriageway, lanes and
 * posted speeds).
 */
import { parseSpeed } from './sign-spacing';

export interface SiteContextInput {
  road_id: string;
  road_name: string;
  network_type?: string;
  carriageway?: string;
  work_zone: { start_slk: number; end_slk: number };
  speed_zones?: {
    approach_start?: string;
    work_zone_start?: string;
    work_zone_end?: string;
    approach_end?: string;
  } | null;
  pavement?: { lanes?: number | null } | null;
}

// "110km/h" or "110" → "110 km/h"; "Unknown" or missing → ''
const known = (v?: string | null) => {
  const n = parseSpeed(v);
  return n ? `${n} km/h` : '';
};

export function siteContextFor(r: SiteContextInput): string {
  const start = r.work_zone.start_slk;
  const end = r.work_zone.end_slk;
  const slk =
    end && end !== start ? `SLK ${start.toFixed(2)}–${end.toFixed(2)}` : `SLK ${start.toFixed(2)}`;
  const parts = [`${r.road_name} (${r.road_id}), ${slk}`];
  if (r.network_type) parts.push(r.network_type);
  if (r.carriageway) parts.push(`${r.carriageway.toLowerCase()} carriageway`);
  if (r.pavement?.lanes) parts.push(`${r.pavement.lanes} lanes`);
  const sz = r.speed_zones;
  if (sz) {
    const speeds = [
      known(sz.approach_start) && `True Left approach ${known(sz.approach_start)}`,
      known(sz.work_zone_start) && `at the work zone ${known(sz.work_zone_start)}`,
      known(sz.approach_end) && `True Right approach ${known(sz.approach_end)}`,
    ].filter(Boolean);
    if (speeds.length) parts.push(`posted speed: ${speeds.join(', ')}`);
  }
  return parts.join('; ');
}

/**
 * Server-side access to Main Roads' ArcGIS map services, with fallbacks.
 *
 * Main Roads' own map server (gisservices.mainroads.wa.gov.au) has been unreliable: in
 * December 2026 its queries stalled, even from a phone in WA. So:
 *
 * - every request has a time limit, so a stalled server can't hang a page;
 * - once a request to their server fails, further requests skip it for a few minutes and go
 *   straight to the fallback (otherwise a work zone report waited 5 s per lookup);
 * - road-network queries (layers 24 and 17) fall back to the copy Main Roads publishes on
 *   Esri's ArcGIS Online. That copy has no region (RA_NAME) or local government (LG_NAME),
 *   so those are filled in from data/road-regions.json (built from the offline road files by
 *   scripts/build-road-regions.mjs). Queries that filter on region can't fall back.
 *
 * Other layers (speed zones, pavement, traffic, intersections) have no online copy; their
 * routes fall back to the offline files in public/data where they exist.
 */
import fs from 'fs';
import path from 'path';

export const MRWA_HOST = 'gisservices.mainroads.wa.gov.au';
export const MRWA_LAYERS = `https://${MRWA_HOST}/arcgis/rest/services/OpenData/RoadAssets_DataPortal/MapServer`;
export const STATE_ROAD_URL = `${MRWA_LAYERS}/24/query`;
export const ALL_ROADS_URL = `${MRWA_LAYERS}/17/query`;
export const ROAD_NETWORK_COPY_URL =
  'https://services2.arcgis.com/cHGEnmsJ165IBJRM/ArcGIS/rest/services/Road_Network_SLK_Search/FeatureServer/0/query';
/** Main Roads' online (ArcGIS Online) intersections layer – names, authority, crash type, no SLKs */
export const INTERSECTIONS_COPY_URL =
  'https://services2.arcgis.com/cHGEnmsJ165IBJRM/ArcGIS/rest/services/Intersection_Roads_Layer_Info/FeatureServer/0/query';

/** How long to skip Main Roads' server after it fails */
const SKIP_AFTER_FAILURE_MS = 3 * 60 * 1000;
let mrwaFailedAt = 0;

/** True while Main Roads' server is being skipped after a recent failure */
export function mrwaRecentlyFailed(): boolean {
  return Date.now() - mrwaFailedAt < SKIP_AFTER_FAILURE_MS;
}

/** For tests */
export function resetMrwaStatus(): void {
  mrwaFailedAt = 0;
}

async function fetchJson(url: string, timeoutMs: number): Promise<any> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (data?.error) throw new Error(data.error.message || 'ArcGIS error');
    return data;
  } finally {
    clearTimeout(timeoutId);
  }
}

function withParams(baseUrl: string, params: Record<string, string>): string {
  const url = new URL(baseUrl);
  Object.entries(params).forEach(([key, value]) => url.searchParams.append(key, value));
  return url.toString();
}

/** Query any ArcGIS layer with a time limit (throws on failure or an ArcGIS error) */
export async function fetchArcgisJson(
  baseUrl: string,
  params: Record<string, string>,
  timeoutMs = 8000
): Promise<any> {
  return fetchJson(withParams(baseUrl, params), timeoutMs);
}

/**
 * Query any Main Roads layer, with a time limit. Throws if their server fails or is being
 * skipped after a recent failure – callers fall back as they see fit.
 */
export async function queryMrwa(
  baseUrl: string,
  params: Record<string, string>,
  timeoutMs = 5000
): Promise<any> {
  const isMrwa = baseUrl.includes(MRWA_HOST);
  if (isMrwa && mrwaRecentlyFailed()) throw new Error('Main Roads map server unavailable');
  try {
    return await fetchJson(withParams(baseUrl, params), timeoutMs);
  } catch (e) {
    if (isMrwa) mrwaFailedAt = Date.now();
    throw e;
  }
}

// ── Region / local government lookup for the ArcGIS Online copy ──────────────────────────

interface RoadRegions {
  regions: string[];
  lgs: string[];
  roads: Record<string, [number, number, number, number][]>;
}
let roadRegions: RoadRegions | null = null;

function loadRoadRegions(): RoadRegions | null {
  if (roadRegions) return roadRegions;
  try {
    const file = path.join(process.cwd(), 'data', 'road-regions.json');
    roadRegions = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    roadRegions = null;
  }
  return roadRegions;
}

let stateRoadNames: Record<string, string> | null = null;

/** Name of a State road (H…, M…) from data/state-road-names.json, e.g. H005 → Great Eastern Hwy */
export function stateRoadName(roadId: string): string | null {
  if (!stateRoadNames) {
    try {
      const file = path.join(process.cwd(), 'data', 'state-road-names.json');
      stateRoadNames = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
      stateRoadNames = {};
    }
  }
  return stateRoadNames![roadId] || null;
}

/**
 * State roads (H…, M…) running through a region, with name and SLK range in that region,
 * from the offline files data/road-regions.json and data/state-road-names.json
 * (scripts/build-road-regions.mjs, scripts/build-road-list.mjs). For the road list when
 * Main Roads' map server is down.
 */
export function stateRoadsInRegion(
  region: string
): { road_id: string; road_name: string; min_slk: number; max_slk: number; region: string }[] {
  const data = loadRoadRegions();
  if (!data) return [];
  const idx = data.regions.indexOf(region);
  if (idx < 0) return [];
  const out = [];
  for (const [id, ranges] of Object.entries(data.roads)) {
    if (!/^[HM]/.test(id)) continue;
    const mine = ranges.filter(([r]) => r === idx);
    if (!mine.length) continue;
    out.push({
      road_id: id,
      road_name: stateRoadName(id) || id,
      min_slk: Math.min(...mine.map((m) => m[2])),
      max_slk: Math.max(...mine.map((m) => m[3])),
      region,
    });
  }
  return out.sort((a, b) => a.road_id.localeCompare(b.road_id, undefined, { numeric: true }));
}

/** Region and local government for a road at an SLK (or its first range if no SLK) */
export function regionForRoad(
  roadId: string,
  slk?: number
): { region: string | null; lg: string | null } {
  const data = loadRoadRegions();
  const ranges = data?.roads[roadId];
  if (!data || !ranges?.length) return { region: null, lg: null };
  const hit =
    (slk !== undefined && ranges.find(([, , min, max]) => slk >= min && slk <= max)) || ranges[0];
  return {
    region: hit[0] >= 0 ? data.regions[hit[0]] : null,
    lg: hit[1] >= 0 ? data.lgs[hit[1]] : null,
  };
}

/**
 * Query the road network (layer 24 = state roads, layer 17 = all roads). If Main Roads'
 * server fails, the same query goes to their ArcGIS Online copy, and RA_NAME / LG_NAME are
 * filled in from the offline road data. Results then carry `fromCopy: true`.
 */
export async function queryRoadNetwork(
  params: Record<string, string>,
  baseUrl: string = STATE_ROAD_URL,
  timeoutMs = 5000
): Promise<any> {
  try {
    return await queryMrwa(baseUrl, params, timeoutMs);
  } catch (e) {
    if (/RA_NAME|LG_NAME/.test(params.where || '')) throw e;
    const wanted = (params.outFields || '*').split(',').map((f) => f.trim());
    const fields = wanted.filter((f) => f !== 'RA_NAME' && f !== 'LG_NAME');
    if (wanted.includes('RA_NAME') || wanted.includes('LG_NAME')) {
      for (const f of ['ROAD', 'START_SLK', 'END_SLK']) if (!fields.includes(f)) fields.push(f);
    }
    const filters = ["CWY <> 'Right'"];
    if (baseUrl === STATE_ROAD_URL) filters.push("NETWORK_TYPE = 'State Road'");
    const where = params.where
      ? `(${params.where}) AND ${filters.join(' AND ')}`
      : filters.join(' AND ');
    const copyParams: Record<string, string> = {
      ...params,
      where,
      outFields: fields.join(',') || '*',
      outSR: '4326',
    };
    if (params.geometry && !params.inSR) copyParams.inSR = '4326';
    const result = await fetchJson(withParams(ROAD_NETWORK_COPY_URL, copyParams), 8000);
    for (const f of result.features || []) {
      const a = f.attributes || {};
      if (wanted.includes('RA_NAME') || wanted.includes('LG_NAME')) {
        const mid =
          typeof a.START_SLK === 'number' && typeof a.END_SLK === 'number'
            ? (a.START_SLK + a.END_SLK) / 2
            : undefined;
        const { region, lg } = regionForRoad(a.ROAD, mid);
        if (wanted.includes('RA_NAME')) a.RA_NAME = region;
        if (wanted.includes('LG_NAME')) a.LG_NAME = lg;
      }
    }
    result.fromCopy = true;
    return result;
  }
}

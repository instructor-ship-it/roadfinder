/**
 * API Route: /api/roads
 *
 * Uses Main Roads WA ArcGIS API for accurate road data and GPS coordinates.
 * Falls back to offline data when API is unavailable.
 *
 * Actions:
 * - list: Get all roads
 * - detail: Get road details
 * - locate: Get GPS coordinates for a specific SLK
 */

import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { roadIdSchema, regionSchema, slkSchema } from '@/lib/validation';
import { parseMrwaSpeed } from '@/lib/mrwa-speed';
import { correctDefaultZones, DEFAULT_ZONE_NOTE } from '@/lib/default-speed-zones';
import {
  STATE_ROAD_URL,
  ALL_ROADS_URL,
  mrwaRecentlyFailed,
  queryMrwa,
  queryRoadNetwork,
  stateRoadsInRegion,
} from '@/lib/mrwa-arcgis';

const SPEED_ZONE_URL =
  'https://gisservices.mainroads.wa.gov.au/arcgis/rest/services/OpenData/RoadAssets_DataPortal/MapServer/8/query';
const PAVEMENT_URL =
  'https://gisservices.mainroads.wa.gov.au/arcgis/rest/services/OpenData/RoadAssets_DataPortal/MapServer/12/query'; // Layer 12 has lane counts and widths

// Cache for offline data
let offlinePavementData: Map<string, any> | null = null;
let offlineTrafficData: Map<string, any> | null = null;

function loadOfflinePavementData(): Map<string, any> {
  if (offlinePavementData) return offlinePavementData;

  try {
    const filePath = path.join(process.cwd(), 'public', 'data', 'pavement-data.json');
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, 'utf-8');
      const data = JSON.parse(content);
      offlinePavementData = new Map();

      for (const road of data.pavement || []) {
        offlinePavementData.set(road.road_id, road);
      }

      console.log(`Loaded ${offlinePavementData.size} roads with offline pavement data`);
    }
  } catch (e) {
    console.error('Error loading offline pavement data:', e);
  }

  return offlinePavementData || new Map();
}

function loadOfflineTrafficData(): Map<string, any> {
  if (offlineTrafficData) return offlineTrafficData;

  try {
    const filePath = path.join(process.cwd(), 'public', 'data', 'traffic-data.json');
    if (fs.existsSync(filePath)) {
      const content = fs.readFileSync(filePath, 'utf-8');
      const data = JSON.parse(content);
      offlineTrafficData = new Map();

      for (const road of data.traffic || []) {
        offlineTrafficData.set(road.road_id, road);
      }

      console.log(`Loaded ${offlineTrafficData.size} roads with offline traffic data`);
    }
  } catch (e) {
    console.error('Error loading offline traffic data:', e);
  }

  return offlineTrafficData || new Map();
}

/**
 * Sanitize a value for use in ArcGIS where clause.
 * Escapes single quotes and removes potentially dangerous characters.
 * Used as defense-in-depth alongside Zod schema validation.
 */
function sanitizeArcGISValue(value: string): string {
  return value
    .replace(/'/g, "''") // Escape single quotes for SQL
    .replace(/;/g, '') // Remove statement terminators
    .replace(/--/g, '') // Remove SQL comments
    .replace(/\/\*/g, '') // Remove block comment start
    .replace(/\*\//g, ''); // Remove block comment end
}

// Road-network layers fall back to Main Roads' ArcGIS Online copy; other layers just fail
// fast (see src/lib/mrwa-arcgis.ts)
async function fetchArcGIS(
  params: Record<string, string>,
  baseUrl: string = STATE_ROAD_URL,
  timeoutMs = 5000
): Promise<any> {
  if (baseUrl === STATE_ROAD_URL || baseUrl === ALL_ROADS_URL) {
    return queryRoadNetwork(params, baseUrl, timeoutMs);
  }
  return queryMrwa(baseUrl, params, timeoutMs);
}

function interpolateGpsFromGeometry(
  geometry: any,
  segmentStartSlk: number,
  segmentEndSlk: number,
  targetSlk: number
): { lat: number; lon: number } | null {
  if (!geometry?.paths || geometry.paths.length === 0) return null;

  const path = geometry.paths[0];
  if (path.length < 2) return null;

  const slkRange = segmentEndSlk - segmentStartSlk;
  if (slkRange <= 0) return null;

  const distances: number[] = [0];
  let totalDistance = 0;

  for (let i = 1; i < path.length; i++) {
    const [lon1, lat1] = path[i - 1];
    const [lon2, lat2] = path[i];
    totalDistance += Math.sqrt(Math.pow(lon2 - lon1, 2) + Math.pow(lat2 - lat1, 2));
    distances.push(totalDistance);
  }

  if (totalDistance === 0) return { lat: path[0][1], lon: path[0][0] };

  const ratio = (targetSlk - segmentStartSlk) / slkRange;
  const targetDistance = ratio * totalDistance;

  for (let i = 1; i < distances.length; i++) {
    if (distances[i] >= targetDistance || i === distances.length - 1) {
      const segRatio =
        distances[i] === distances[i - 1]
          ? 0
          : (targetDistance - distances[i - 1]) / (distances[i] - distances[i - 1]);

      const [lon1, lat1] = path[i - 1];
      const [lon2, lat2] = path[i];

      return {
        lon: lon1 + (lon2 - lon1) * segRatio,
        lat: lat1 + (lat2 - lat1) * segRatio,
      };
    }
  }

  return { lat: path[path.length - 1][1], lon: path[path.length - 1][0] };
}

// Offline speed zones (public/data/speed-zones.json), used when Main Roads' server fails
let offlineSpeedZones: Map<
  string,
  {
    start_slk: number;
    end_slk: number;
    speed_limit: number;
    carriageway: string;
    is_default?: boolean;
  }[]
> | null = null;

function loadOfflineSpeedZones() {
  if (offlineSpeedZones) return offlineSpeedZones;
  offlineSpeedZones = new Map();
  try {
    const filePath = path.join(process.cwd(), 'public', 'data', 'speed-zones.json');
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    for (const z of data.speedZones || []) {
      const list = offlineSpeedZones.get(z.road_id) || [];
      list.push(z);
      offlineSpeedZones.set(z.road_id, list);
    }
  } catch (e) {
    console.error('Error loading offline speed zones:', e);
  }
  return offlineSpeedZones;
}

function offlineSpeedLimit(roadId: string, slk: number): { speed: string; cwy: string } {
  const zones = loadOfflineSpeedZones().get(roadId) || [];
  const zone =
    zones.find((z) => slk >= z.start_slk && slk <= z.end_slk && z.carriageway !== 'Right') ||
    zones.find((z) => slk >= z.start_slk && slk <= z.end_slk);
  return zone
    ? {
        // same form as Main Roads ("110km/h"); default zones say so
        speed: `${zone.speed_limit}km/h${zone.is_default ? ` (${DEFAULT_ZONE_NOTE})` : ''}`,
        cwy: zone.carriageway || 'Unknown',
      }
    : { speed: 'Unknown', cwy: 'Unknown' };
}

// Date of the app's own copy of the Main Roads data (public/data/metadata.json)
let offlineDataDate: string | null | undefined;
function loadOfflineDataDate(): string | null {
  if (offlineDataDate !== undefined) return offlineDataDate;
  try {
    const filePath = path.join(process.cwd(), 'public', 'data', 'metadata.json');
    offlineDataDate = JSON.parse(fs.readFileSync(filePath, 'utf8')).download_date || null;
  } catch {
    offlineDataDate = null;
  }
  return offlineDataDate ?? null;
}

interface RoadSpeedZone {
  road_id: string;
  road_name: string;
  start_slk: number;
  end_slk: number;
  speed_limit: number;
  carriageway: string;
  is_default?: boolean;
}

async function roadSpeedZones(roadId: string): Promise<{
  road_id: string;
  source: 'mrwa' | 'app-copy';
  data_date: string | null;
  zones: RoadSpeedZone[];
}> {
  try {
    const result = await fetchArcGIS(
      {
        where: `ROAD = '${sanitizeArcGISValue(roadId)}'`,
        outFields: 'ROAD,ROAD_NAME,START_SLK,END_SLK,SPEED_LIMIT,CWY',
        returnGeometry: 'false',
        resultRecordCount: '2000',
        f: 'json',
      },
      SPEED_ZONE_URL
    );
    const zones: RoadSpeedZone[] = [];
    for (const f of result.features || []) {
      const a = f.attributes || {};
      const speed = parseMrwaSpeed(a.SPEED_LIMIT);
      if (!speed || typeof a.START_SLK !== 'number' || typeof a.END_SLK !== 'number') continue;
      zones.push({
        road_id: roadId,
        road_name: a.ROAD_NAME || '',
        start_slk: a.START_SLK,
        end_slk: a.END_SLK,
        speed_limit: speed.speed,
        carriageway: a.CWY || 'Single',
        ...(speed.isDefault ? { is_default: true } : {}),
      });
    }
    if (zones.length > 0) {
      return { road_id: roadId, source: 'mrwa', data_date: new Date().toISOString(), zones };
    }
  } catch {
    // Main Roads unavailable: use the app's copy below
  }
  const zones = (loadOfflineSpeedZones().get(roadId) || []).map((z: any) => ({
    road_id: roadId,
    road_name: z.road_name || '',
    start_slk: z.start_slk,
    end_slk: z.end_slk,
    speed_limit: z.speed_limit,
    carriageway: z.carriageway || 'Single',
    ...(z.is_default ? { is_default: true } : {}),
  }));
  return { road_id: roadId, source: 'app-copy', data_date: loadOfflineDataDate(), zones };
}

// Get speed limit for a specific road and SLK (Main Roads first, offline file if that fails)
async function getSpeedLimit(roadId: string, slk: number): Promise<{ speed: string; cwy: string }> {
  try {
    const query = {
      where: `ROAD = '${sanitizeArcGISValue(roadId)}' AND START_SLK <= ${Number(slk)} AND END_SLK >= ${Number(slk)}`,
      outFields: 'SPEED_LIMIT,CWY',
      returnGeometry: 'false',
      f: 'json',
    };

    const result = await fetchArcGIS(query, SPEED_ZONE_URL);

    if (result.features && result.features.length > 0) {
      const attrs = result.features[0].attributes;
      if (parseMrwaSpeed(attrs.SPEED_LIMIT)?.isDefault) {
        // "50 in built-up areas or 110 outside": work out which from the road's other zones
        return defaultZoneSpeed(roadId, slk, attrs.CWY || 'Unknown');
      }
      return {
        speed: attrs.SPEED_LIMIT || 'Unknown',
        cwy: attrs.CWY || 'Unknown',
      };
    }
    return { speed: 'Unknown', cwy: 'Unknown' };
  } catch {
    return offlineSpeedLimit(roadId, slk);
  }
}

// A work zone lookup asks for the speed at up to six points: fetch each road once
const correctedZoneCache = new Map<string, { at: number; zones: RoadSpeedZone[] }>();
const CORRECTED_ZONE_TTL_MS = 10 * 60 * 1000;

/** Speed for a Main Roads default zone, worked out from the road's signed zones */
async function defaultZoneSpeed(
  roadId: string,
  slk: number,
  cwy: string
): Promise<{ speed: string; cwy: string }> {
  let cached = correctedZoneCache.get(roadId);
  if (!cached || Date.now() - cached.at > CORRECTED_ZONE_TTL_MS) {
    const { zones } = await roadSpeedZones(roadId);
    cached = { at: Date.now(), zones: correctDefaultZones(zones) };
    correctedZoneCache.set(roadId, cached);
  }
  const corrected = cached.zones;
  const zone =
    corrected.find((z) => slk >= z.start_slk && slk <= z.end_slk && z.carriageway === cwy) ||
    corrected.find((z) => slk >= z.start_slk && slk <= z.end_slk);
  const speed = zone?.speed_limit ?? 110;
  return { speed: `${speed}km/h (${DEFAULT_ZONE_NOTE})`, cwy };
}

// Get pavement data (lanes, width) for a specific road and SLK
async function getPavementData(
  roadId: string,
  slk: number
): Promise<{
  lanes: number | null;
  width_m: number | null;
  cwy: string;
  total_pave_width: number | null;
  total_seal_width: number | null;
  sealed_shoulder_l: number | null;
  sealed_shoulder_r: number | null;
  unsealed_shoulder_l: number | null;
  unsealed_shoulder_r: number | null;
  kerb_l: string | null;
  kerb_r: string | null;
  source?: string;
}> {
  const defaultResult = {
    lanes: null,
    width_m: null,
    cwy: 'Single',
    total_pave_width: null,
    total_seal_width: null,
    sealed_shoulder_l: null,
    sealed_shoulder_r: null,
    unsealed_shoulder_l: null,
    unsealed_shoulder_r: null,
    kerb_l: null,
    kerb_r: null,
  };

  // Check if offline mode
  const isOffline = process.env.OFFLINE_MODE === 'true';

  if (!isOffline) {
    try {
      const query = {
        where: `ROAD = '${sanitizeArcGISValue(roadId)}' AND START_SLK <= ${Number(slk)} AND END_SLK >= ${Number(slk)}`,
        outFields:
          'NO_OF_LANES,TRAFFICABLE_SURF_WIDTH,CWY,TOTAL_PAVE_WIDTH,TOTAL_SEAL_WIDTH,SEALED_SHOULDER_L,SEALED_SHOULDER_R,UNSEALED_SHOULDER_L,UNSEALED_SHOULDER_R,KERB_L,KERB_R',
        returnGeometry: 'false',
        f: 'json',
      };

      const result = await fetchArcGIS(query, PAVEMENT_URL);

      if (result.features && result.features.length > 0) {
        const attrs = result.features[0].attributes;
        return {
          lanes: attrs.NO_OF_LANES || null,
          width_m: attrs.TRAFFICABLE_SURF_WIDTH || null,
          cwy: attrs.CWY || 'Single',
          total_pave_width: attrs.TOTAL_PAVE_WIDTH || null,
          total_seal_width: attrs.TOTAL_SEAL_WIDTH || null,
          sealed_shoulder_l: attrs.SEALED_SHOULDER_L || null,
          sealed_shoulder_r: attrs.SEALED_SHOULDER_R || null,
          unsealed_shoulder_l: attrs.UNSEALED_SHOULDER_L || null,
          unsealed_shoulder_r: attrs.UNSEALED_SHOULDER_R || null,
          kerb_l: attrs.KERB_L || null,
          kerb_r: attrs.KERB_R || null,
          source: 'Online: MRWA Layer 12',
        };
      }
    } catch (e) {
      console.log('Pavement API failed, trying offline data');
    }
  }

  // Fall back to offline data
  const offlineData = loadOfflinePavementData();
  const roadPavement = offlineData.get(roadId);

  if (roadPavement && roadPavement.segments) {
    // Find segment containing the SLK
    const segment = roadPavement.segments.find(
      (seg: any) => seg.start_slk <= slk && seg.end_slk >= slk
    );

    if (segment) {
      return {
        lanes: segment.lanes,
        width_m: segment.trafficable_width,
        cwy: segment.cwy || 'Single',
        total_pave_width: segment.total_pave_width,
        total_seal_width: segment.total_seal_width,
        sealed_shoulder_l: segment.sealed_shoulder_l,
        sealed_shoulder_r: segment.sealed_shoulder_r,
        unsealed_shoulder_l: segment.unsealed_shoulder_l,
        unsealed_shoulder_r: segment.unsealed_shoulder_r,
        kerb_l: segment.kerb_l,
        kerb_r: segment.kerb_r,
        source: 'Offline: Cached pavement data',
      };
    }
  }

  return defaultResult;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get('action');

  // SPEEDZONES: all speed zones for one road, for phones that have none saved.
  // Main Roads first; the app's own copy (public/data/speed-zones.json) if that fails.
  if (action === 'speedzones') {
    const parsed = roadIdSchema.safeParse(searchParams.get('road_id') || '');
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid road_id' }, { status: 400 });
    }
    return NextResponse.json(await roadSpeedZones(parsed.data));
  }

  // REGIONS: Get list of available regions
  if (action === 'regions') {
    try {
      // Get all roads and extract unique regions
      const query = {
        where: "ROAD LIKE 'H%' OR ROAD LIKE 'M%'",
        outFields: 'RA_NAME',
        returnGeometry: 'false',
        f: 'json',
        resultRecordCount: '2000',
      };

      const result = await fetchArcGIS(query);

      if (!result.features) {
        return NextResponse.json({ error: 'Failed to fetch regions' }, { status: 500 });
      }

      // Extract unique regions from features
      const regionSet = new Set<string>();
      for (const f of result.features) {
        const region = f.attributes.RA_NAME;
        if (region && region.trim() !== '') {
          regionSet.add(region.trim());
        }
      }

      const regions = Array.from(regionSet).sort();

      return NextResponse.json({ regions });
    } catch (error) {
      return NextResponse.json({ error: 'Failed to fetch regions from MRWA API' }, { status: 500 });
    }
  }

  // LIST: Get all roads (optionally filtered by region)
  if (action === 'list') {
    const region = searchParams.get('region');

    try {
      // Validate region if provided
      if (region && region.trim() !== '') {
        const regionResult = regionSchema.safeParse(region);
        if (!regionResult.success) {
          return NextResponse.json({ error: 'Invalid region parameter' }, { status: 400 });
        }
      }

      // Build where clause - filter by region if provided
      let whereClause = "ROAD LIKE 'H%' OR ROAD LIKE 'M%'";
      if (region && region.trim() !== '') {
        whereClause = `(ROAD LIKE 'H%' OR ROAD LIKE 'M%') AND RA_NAME = '${sanitizeArcGISValue(region)}'`;
      }

      const query = {
        where: whereClause,
        outFields: 'ROAD,ROAD_NAME,START_SLK,END_SLK,RA_NAME',
        returnGeometry: 'false',
        f: 'json',
        resultRecordCount: '2000',
        orderByFields: 'ROAD',
      };

      // Main Roads' server known to be down: answer straight from the app's own data
      if (region && region.trim() !== '' && mrwaRecentlyFailed()) {
        const roads = stateRoadsInRegion(region.trim());
        if (roads.length) return NextResponse.json({ roads, source: 'offline' });
      }

      let result: any;
      try {
        result = await fetchArcGIS(query);
      } catch (e) {
        // Main Roads' map server down: the online copy has no region field, so use the
        // app's own road/region data
        if (region && region.trim() !== '') {
          const roads = stateRoadsInRegion(region.trim());
          if (roads.length) return NextResponse.json({ roads, source: 'offline' });
        }
        throw e;
      }

      if (!result.features) {
        return NextResponse.json({ error: 'Failed to fetch roads' }, { status: 500 });
      }

      // Aggregate SLK ranges per road
      const roadMap = new Map<
        string,
        { name: string; minSlk: number; maxSlk: number; region: string }
      >();

      for (const f of result.features) {
        const id = f.attributes.ROAD;
        const startSlk = f.attributes.START_SLK;
        const endSlk = f.attributes.END_SLK;

        if (roadMap.has(id)) {
          const existing = roadMap.get(id)!;
          existing.minSlk = Math.min(existing.minSlk, startSlk);
          existing.maxSlk = Math.max(existing.maxSlk, endSlk);
        } else {
          roadMap.set(id, {
            name: f.attributes.ROAD_NAME,
            minSlk: startSlk,
            maxSlk: endSlk,
            region: f.attributes.RA_NAME,
          });
        }
      }

      const roads = Array.from(roadMap.entries()).map(([id, data]) => ({
        road_id: id,
        road_name: data.name,
        min_slk: data.minSlk,
        max_slk: data.maxSlk,
        region: data.region,
      }));

      return NextResponse.json({
        roads: roads.sort((a, b) =>
          a.road_id.localeCompare(b.road_id, undefined, { numeric: true })
        ),
      });
    } catch (error) {
      return NextResponse.json({ error: 'Failed to fetch roads from MRWA API' }, { status: 500 });
    }
  }

  // DETAIL: Get road details
  if (action === 'detail') {
    const roadId = searchParams.get('road_id');
    if (!roadId) {
      return NextResponse.json({ error: 'road_id required' }, { status: 400 });
    }

    // Validate road_id format to prevent injection
    const roadIdResult = roadIdSchema.safeParse(roadId);
    if (!roadIdResult.success) {
      return NextResponse.json({ error: 'Invalid road_id format' }, { status: 400 });
    }

    try {
      const query = {
        where: `ROAD = '${sanitizeArcGISValue(roadId)}'`,
        outFields: 'ROAD,ROAD_NAME,START_SLK,END_SLK,RA_NAME',
        returnGeometry: 'false',
        f: 'json',
        resultRecordCount: '100',
      };

      const result = await fetchArcGIS(query);

      if (!result.features || result.features.length === 0) {
        return NextResponse.json({ error: 'Road not found' }, { status: 404 });
      }

      const segments = result.features.map((f: any) => ({
        start_slk: f.attributes.START_SLK,
        end_slk: f.attributes.END_SLK,
        region: f.attributes.RA_NAME,
      }));

      const minSlk = Math.min(...segments.map((s: any) => s.start_slk));
      const maxSlk = Math.max(...segments.map((s: any) => s.end_slk));

      return NextResponse.json({
        road: {
          road_id: roadId,
          road_name: result.features[0].attributes.ROAD_NAME,
          min_slk: minSlk,
          max_slk: maxSlk,
          segments: segments,
        },
      });
    } catch (error) {
      return NextResponse.json({ error: 'Failed to fetch road details' }, { status: 500 });
    }
  }

  // LOCATE: Get GPS coordinates for SLK
  if (action === 'locate') {
    const roadId = searchParams.get('road_id');
    const slkStr = searchParams.get('slk');

    if (!roadId || !slkStr) {
      return NextResponse.json({ error: 'road_id and slk required' }, { status: 400 });
    }

    // Validate road_id format to prevent injection
    const roadIdResult = roadIdSchema.safeParse(roadId);
    if (!roadIdResult.success) {
      return NextResponse.json({ error: 'Invalid road_id format' }, { status: 400 });
    }

    const targetSlk = parseFloat(slkStr);
    if (isNaN(targetSlk)) {
      return NextResponse.json({ error: 'Invalid SLK value' }, { status: 400 });
    }

    // Validate SLK range
    const slkResult = slkSchema.safeParse(targetSlk);
    if (!slkResult.success) {
      return NextResponse.json({ error: 'SLK value out of range' }, { status: 400 });
    }

    try {
      const query = {
        where: `ROAD = '${sanitizeArcGISValue(roadId)}' AND START_SLK <= ${targetSlk} AND END_SLK >= ${targetSlk}`,
        outFields: 'ROAD,ROAD_NAME,START_SLK,END_SLK,RA_NAME',
        returnGeometry: 'true',
        f: 'json',
      };

      const result = await fetchArcGIS(query);

      if (!result.features || result.features.length === 0) {
        // Try to find closest segment
        const rangeQuery = {
          where: `ROAD = '${sanitizeArcGISValue(roadId)}'`,
          outFields: 'ROAD,ROAD_NAME,START_SLK,END_SLK,RA_NAME',
          returnGeometry: 'true',
          f: 'json',
          resultRecordCount: '100',
        };

        const rangeResult = await fetchArcGIS(rangeQuery);

        if (!rangeResult.features || rangeResult.features.length === 0) {
          return NextResponse.json({ error: 'Road not found' }, { status: 404 });
        }

        let closest: any = null;
        let minDist = Infinity;

        for (const f of rangeResult.features) {
          const dist = Math.min(
            Math.abs(targetSlk - f.attributes.START_SLK),
            Math.abs(targetSlk - f.attributes.END_SLK)
          );
          if (dist < minDist) {
            minDist = dist;
            closest = f;
          }
        }

        if (closest && minDist < 5) {
          const coords = interpolateGpsFromGeometry(
            closest.geometry,
            closest.attributes.START_SLK,
            closest.attributes.END_SLK,
            targetSlk
          );

          if (coords) {
            return NextResponse.json({
              road_id: roadId,
              road_name: closest.attributes.ROAD_NAME,
              slk: targetSlk,
              latitude: coords.lat,
              longitude: coords.lon,
              speed_limit: 'Unknown',
              google_maps_url: `https://www.google.com/maps?q=${coords.lat},${coords.lon}`,
              google_maps_directions: `https://www.google.com/maps/dir/?api=1&destination=${coords.lat},${coords.lon}`,
              note: `SLK ${targetSlk} is outside the road range. Nearest position found.`,
            });
          }
        }

        return NextResponse.json(
          {
            error: `SLK ${targetSlk} is out of range for road ${roadId}`,
          },
          { status: 400 }
        );
      }

      const feature = result.features[0];
      const attrs = feature.attributes;
      const coords = interpolateGpsFromGeometry(
        feature.geometry,
        attrs.START_SLK,
        attrs.END_SLK,
        targetSlk
      );

      if (!coords) {
        return NextResponse.json({ error: 'Could not determine GPS coordinates' }, { status: 500 });
      }

      return NextResponse.json({
        road_id: attrs.ROAD,
        road_name: attrs.ROAD_NAME,
        slk: targetSlk,
        latitude: coords.lat,
        longitude: coords.lon,
        speed_limit: 'Unknown',
        google_maps_url: `https://www.google.com/maps?q=${coords.lat},${coords.lon}`,
        google_maps_directions: `https://www.google.com/maps/dir/?api=1&destination=${coords.lat},${coords.lon}`,
      });
    } catch (error) {
      return NextResponse.json({ error: 'Failed to get GPS coordinates' }, { status: 500 });
    }
  }

  return NextResponse.json(
    { error: 'Invalid action. Use: list, detail, or locate' },
    { status: 400 }
  );
}

// Work Zone POST handler
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { road_id, start_slk, end_slk } = body;

    if (!road_id || start_slk === undefined) {
      return NextResponse.json({ error: 'road_id and start_slk required' }, { status: 400 });
    }

    // Validate road_id format to prevent injection
    const roadIdResult = roadIdSchema.safeParse(road_id);
    if (!roadIdResult.success) {
      return NextResponse.json({ error: 'Invalid road_id format' }, { status: 400 });
    }

    const startSlk = parseFloat(start_slk);
    const endSlk = end_slk !== undefined ? parseFloat(end_slk) : undefined;

    if (isNaN(startSlk) || (endSlk !== undefined && isNaN(endSlk))) {
      return NextResponse.json({ error: 'Invalid SLK values' }, { status: 400 });
    }

    // Validate SLK ranges
    if (!slkSchema.safeParse(startSlk).success) {
      return NextResponse.json({ error: 'Start SLK out of range' }, { status: 400 });
    }
    if (endSlk !== undefined && !slkSchema.safeParse(endSlk).success) {
      return NextResponse.json({ error: 'End SLK out of range' }, { status: 400 });
    }

    if (endSlk !== undefined && startSlk > endSlk) {
      return NextResponse.json(
        { error: 'Start SLK must be less than or equal to End SLK' },
        { status: 400 }
      );
    }

    // Calculate TC Zone
    const tcStartSlk = startSlk - 0.1;
    const tcEndSlk = endSlk !== undefined ? endSlk + 0.1 : startSlk + 0.1;

    // Determine if this is a state road (H/M prefix) or local road
    const isStateRoad = road_id.startsWith('H') || road_id.startsWith('M');
    const roadLayerUrl = isStateRoad ? STATE_ROAD_URL : ALL_ROADS_URL;

    // Get road geometry within TC zone
    const query = {
      where: `ROAD = '${sanitizeArcGISValue(road_id)}' AND START_SLK < ${tcEndSlk} AND END_SLK > ${tcStartSlk}`,
      outFields: 'ROAD,ROAD_NAME,START_SLK,END_SLK,RA_NAME,NETWORK_TYPE',
      returnGeometry: 'true',
      f: 'json',
    };

    let result = await fetchArcGIS(query, roadLayerUrl);

    // If not found in expected layer, try the other layer
    if (!result.features || result.features.length === 0) {
      const fallbackUrl = isStateRoad ? ALL_ROADS_URL : STATE_ROAD_URL;
      result = await fetchArcGIS(query, fallbackUrl);
    }

    if (!result.features || result.features.length === 0) {
      return NextResponse.json(
        { error: 'Road not found or SLK range out of bounds' },
        { status: 404 }
      );
    }

    const getPosition = (slk: number) => {
      for (const f of result.features) {
        if (slk >= f.attributes.START_SLK && slk <= f.attributes.END_SLK) {
          return interpolateGpsFromGeometry(
            f.geometry,
            f.attributes.START_SLK,
            f.attributes.END_SLK,
            slk
          );
        }
      }
      return null;
    };

    const attrs = result.features[0].attributes;
    const networkType = attrs.NETWORK_TYPE || (isStateRoad ? 'State Road' : 'Local Road');

    const tcStart = getPosition(tcStartSlk);
    const tcEnd = getPosition(tcEndSlk);
    const workZoneStart = getPosition(startSlk);
    const workZoneEnd = endSlk !== undefined ? getPosition(endSlk) : null;
    const midSlk = (tcStartSlk + tcEndSlk) / 2;
    const midPosition = getPosition(midSlk);

    // Calculate TC zone length
    let tcLengthM = 0;
    if (tcStart && tcEnd) {
      const R = 6371000;
      const dLat = ((tcEnd.lat - tcStart.lat) * Math.PI) / 180;
      const dLon = ((tcEnd.lon - tcStart.lon) * Math.PI) / 180;
      const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos((tcStart.lat * Math.PI) / 180) *
          Math.cos((tcEnd.lat * Math.PI) / 180) *
          Math.sin(dLon / 2) *
          Math.sin(dLon / 2);
      tcLengthM = Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
    }

    // Calculate work zone length
    let workZoneLengthM = 0;
    if (endSlk !== undefined) {
      workZoneLengthM = Math.round((endSlk - startSlk) * 1000);
    }

    // Fetch speed limits for all positions (may not be available for local roads)
    const approachStartSpeed = await getSpeedLimit(road_id, startSlk - 0.2);
    const tcStartSpeed = await getSpeedLimit(road_id, tcStartSlk);
    const workZoneStartSpeed = await getSpeedLimit(road_id, startSlk);
    const workZoneEndSpeed =
      endSlk !== undefined ? await getSpeedLimit(road_id, endSlk) : workZoneStartSpeed;
    const tcEndSpeed = await getSpeedLimit(road_id, tcEndSlk);
    const approachEndSpeed =
      endSlk !== undefined
        ? await getSpeedLimit(road_id, endSlk + 0.2)
        : await getSpeedLimit(road_id, startSlk + 0.2);

    // Fetch pavement data (lanes, width) at work zone start
    const pavementData = await getPavementData(road_id, startSlk);

    return NextResponse.json({
      road_id: attrs.ROAD,
      road_name: attrs.ROAD_NAME,
      network_type: networkType,

      // Work Zone (always provided)
      work_zone: {
        start_slk: startSlk,
        end_slk: endSlk !== undefined ? endSlk : startSlk,
        length_m: workZoneLengthM,
        start: workZoneStart
          ? {
              lat: workZoneStart.lat,
              lon: workZoneStart.lon,
              speed: workZoneStartSpeed.speed,
              cwy: workZoneStartSpeed.cwy,
            }
          : null,
        end: workZoneEnd
          ? {
              lat: workZoneEnd.lat,
              lon: workZoneEnd.lon,
              speed: workZoneEndSpeed.speed,
              cwy: workZoneEndSpeed.cwy,
            }
          : null,
      },

      // TC Positions (±100m from work zone)
      tc_positions: {
        start_slk: tcStartSlk,
        end_slk: tcEndSlk,
        start: tcStart
          ? { lat: tcStart.lat, lon: tcStart.lon, speed: tcStartSpeed.speed, cwy: tcStartSpeed.cwy }
          : null,
        end: tcEnd
          ? { lat: tcEnd.lat, lon: tcEnd.lon, speed: tcEndSpeed.speed, cwy: tcEndSpeed.cwy }
          : null,
        tc_length_m: tcLengthM,
      },

      // Approach Signs (±200m from work zone)
      approach_signs: {
        start_slk: startSlk - 0.2,
        end_slk: endSlk !== undefined ? endSlk + 0.2 : startSlk + 0.2,
        start: null,
        end: null,
      },

      speed_zones: {
        approach_start: approachStartSpeed.speed,
        tc_start: tcStartSpeed.speed,
        work_zone_start: workZoneStartSpeed.speed,
        work_zone_end: workZoneEndSpeed.speed,
        tc_end: tcEndSpeed.speed,
        approach_end: approachEndSpeed.speed,
      },

      carriageway: workZoneStartSpeed.cwy,

      // Pavement data (lanes, width, shoulders)
      pavement: {
        lanes: pavementData.lanes,
        width_m: pavementData.width_m,
        cwy: pavementData.cwy,
        total_pave_width: pavementData.total_pave_width,
        total_seal_width: pavementData.total_seal_width,
        sealed_shoulder_l: pavementData.sealed_shoulder_l,
        sealed_shoulder_r: pavementData.sealed_shoulder_r,
        unsealed_shoulder_l: pavementData.unsealed_shoulder_l,
        unsealed_shoulder_r: pavementData.unsealed_shoulder_r,
        kerb_l: pavementData.kerb_l,
        kerb_r: pavementData.kerb_r,
      },

      midpoint: midPosition ? { lat: midPosition.lat, lon: midPosition.lon, slk: midSlk } : null,

      google_maps: {
        work_zone_start: workZoneStart
          ? `https://www.google.com/maps/dir/?api=1&destination=${workZoneStart.lat},${workZoneStart.lon}`
          : null,
        work_zone_end: workZoneEnd
          ? `https://www.google.com/maps/dir/?api=1&destination=${workZoneEnd.lat},${workZoneEnd.lon}`
          : null,
        tc_start: tcStart
          ? `https://www.google.com/maps/dir/?api=1&destination=${tcStart.lat},${tcStart.lon}`
          : null,
        tc_end: tcEnd
          ? `https://www.google.com/maps/dir/?api=1&destination=${tcEnd.lat},${tcEnd.lon}`
          : null,
      },
    });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to process work zone request' }, { status: 500 });
  }
}

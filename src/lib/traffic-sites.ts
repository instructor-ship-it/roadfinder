/**
 * Where is a traffic count site? The offline count data (public/data/traffic-data.json)
 * only describes each site in words – "East of Berry Brow Rd", "West of Kalamunda Rd" – with
 * no coordinates. The named cross road is found in Main Roads' online intersections layer
 * (the intersection with the counted road), which places the site to within a few hundred
 * metres: enough to pick the count closest to the work zone and say how far away it is.
 */

import { fetchArcgisJson, INTERSECTIONS_COPY_URL } from './mrwa-arcgis';
import { normaliseRoadName } from './intersections-copy';

/** "East of Berry Brow Rd" → { side: 'East', crossRoad: 'Berry Brow Rd' } */
export function parseSiteLocation(desc: string): { side: string | null; crossRoad: string } | null {
  const text = (desc || '').trim();
  const m = text.match(/^(north|south|east|west)(?:-?\s*(?:east|west))?\s+of\s+(.+)$/i);
  if (m)
    return { side: m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(), crossRoad: clean(m[2]) };
  const at = text.match(/^(?:at|near)\s+(.+)$/i);
  if (at) return { side: null, crossRoad: clean(at[1]) };
  return null;
}

function clean(s: string): string {
  return s
    .replace(/\(.*?\)/g, '')
    .replace(/\s+(?:intersection|int|bridge|overpass|turnoff|turn-off).*$/i, '')
    .trim();
}

/** Compare road names loosely: "NORTHAM-PITHARA RD" ≈ "Northam Pithara Rd" */
function key(name: string): string {
  return normaliseRoadName(name).replace(/\s/g, '');
}

export interface RoadIntersectionPoint {
  crossRoad: string;
  lat: number;
  lon: number;
}

const cache = new Map<string, { at: number; points: RoadIntersectionPoint[] }>();
const CACHE_MS = 6 * 60 * 60 * 1000;

/** Every intersection on a road within a region (from the online intersections layer) */
export async function intersectionsOnRoad(
  roadName: string,
  region: string | null
): Promise<RoadIntersectionPoint[]> {
  const road = normaliseRoadName(roadName).replace(/'/g, "''");
  const cacheKey = `${road}|${region || ''}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.points;

  let where = `ROAD = '${road}'`;
  if (region) where += ` AND REGION_NAME = '${region.replace(/'/g, "''")}'`;
  const points: RoadIntersectionPoint[] = [];
  for (let offset = 0; offset < 5000; offset += 1000) {
    const data = await fetchArcgisJson(
      INTERSECTIONS_COPY_URL,
      {
        where,
        outFields: 'INT_ROAD',
        returnGeometry: 'true',
        outSR: '4326',
        resultOffset: String(offset),
        resultRecordCount: '1000',
        f: 'json',
      },
      8000
    );
    for (const f of data.features || []) {
      if (f.geometry && f.attributes?.INT_ROAD)
        points.push({ crossRoad: f.attributes.INT_ROAD, lat: f.geometry.y, lon: f.geometry.x });
    }
    if (!data.exceededTransferLimit) break;
  }
  cache.set(cacheKey, { at: Date.now(), points });
  return points;
}

export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/** Compass direction from the work zone to the site, e.g. "west" */
export function direction(fromLat: number, fromLon: number, toLat: number, toLon: number): string {
  const y = Math.sin(((toLon - fromLon) * Math.PI) / 180) * Math.cos((toLat * Math.PI) / 180);
  const x =
    Math.cos((fromLat * Math.PI) / 180) * Math.sin((toLat * Math.PI) / 180) -
    Math.sin((fromLat * Math.PI) / 180) *
      Math.cos((toLat * Math.PI) / 180) *
      Math.cos(((toLon - fromLon) * Math.PI) / 180);
  const deg = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  return ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][
    Math.round(deg / 45) % 8
  ];
}

/**
 * Position of a count site: the intersection of the counted road with the cross road
 * named in its description (nearest to the work zone if the name occurs more than once).
 */
export function locateSite(
  locationDesc: string,
  points: RoadIntersectionPoint[],
  near: { lat: number; lon: number }
): { lat: number; lon: number; crossRoad: string } | null {
  const parsed = parseSiteLocation(locationDesc);
  if (!parsed) return null;
  const want = key(parsed.crossRoad);
  if (!want) return null;
  const matches = points.filter((p) => {
    const k = key(p.crossRoad);
    return k === want || (want.length >= 6 && (k.startsWith(want) || want.startsWith(k)));
  });
  if (!matches.length) return null;
  matches.sort(
    (a, b) =>
      distanceKm(near.lat, near.lon, a.lat, a.lon) - distanceKm(near.lat, near.lon, b.lat, b.lon)
  );
  return { lat: matches[0].lat, lon: matches[0].lon, crossRoad: parsed.crossRoad };
}

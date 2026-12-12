/**
 * Intersections from Main Roads' ArcGIS Online layer "Intersection_Roads_Layer_Info".
 *
 * Used when Main Roads' own map server (gisservices.mainroads.wa.gov.au, layer 6) is down.
 * The layer has one row per road at each intersection (so two rows for a crossroads):
 *   INT_NO, ROAD, INT_ROAD (road names, e.g. "CHESTER PASS RD"), INTERSECTION_DESC,
 *   INTERSECTION_AUTHORITY ("State : State", "State : Local", "Local : Local"),
 *   LG_NAME, REGION_NAME, Crash_Type_Description, point geometry in WGS 84.
 * It has no SLKs: those are worked out from the road's geometry (Road_Network_SLK_Search,
 * through queryRoadNetwork, which itself falls back to the online copy).
 */

import {
  ALL_ROADS_URL,
  INTERSECTIONS_COPY_URL,
  fetchArcgisJson,
  queryRoadNetwork,
} from './mrwa-arcgis';
import type { IntersectionNode, TcZoneResult } from './mrwa_api';

export interface CopyIntersection {
  intNo: number;
  roads: string[];
  description: string;
  authority: string;
  lgName: string;
  region: string;
  crashes: string;
  lat: number;
  lon: number;
}

/** Points further than this from the road line are intersections of other roads */
const MAX_OFFSET_M = 40;

/** Group the layer's rows (one per road) into one record per intersection */
export function groupIntersectionRows(features: any[]): CopyIntersection[] {
  const byNo = new Map<number, CopyIntersection>();
  for (const f of features) {
    const a = f.attributes || {};
    const lon = f.geometry?.x ?? a.LONGITUDE;
    const lat = f.geometry?.y ?? a.LATITUDE;
    if (typeof lat !== 'number' || typeof lon !== 'number' || a.INT_NO == null) continue;
    let rec = byNo.get(a.INT_NO);
    if (!rec) {
      rec = {
        intNo: a.INT_NO,
        roads: [],
        description: a.INTERSECTION_DESC || '',
        authority: a.INTERSECTION_AUTHORITY || '',
        lgName: a.LG_NAME || '',
        region: a.REGION_NAME || '',
        crashes: a.Crash_Type_Description || '',
        lat,
        lon,
      };
      byNo.set(a.INT_NO, rec);
    }
    for (const r of [a.ROAD, a.INT_ROAD]) {
      const name = typeof r === 'string' ? r.trim() : '';
      if (name && !rec.roads.includes(name)) rec.roads.push(name);
    }
  }
  return [...byNo.values()];
}

/** Query the layer inside a box (degrees, WGS 84) */
export async function queryIntersectionsCopy(
  box: { minLon: number; minLat: number; maxLon: number; maxLat: number },
  timeoutMs = 8000
): Promise<CopyIntersection[]> {
  const data = await fetchArcgisJson(
    INTERSECTIONS_COPY_URL,
    {
      geometry: `${box.minLon},${box.minLat},${box.maxLon},${box.maxLat}`,
      geometryType: 'esriGeometryEnvelope',
      inSR: '4326',
      outSR: '4326',
      spatialRel: 'esriSpatialRelIntersects',
      outFields:
        'INT_NO,ROAD,INT_ROAD,INTERSECTION_DESC,INTERSECTION_AUTHORITY,LG_NAME,REGION_NAME,Crash_Type_Description',
      returnGeometry: 'true',
      resultRecordCount: '1000',
      f: 'json',
    },
    timeoutMs
  );
  return groupIntersectionRows(data.features || []);
}

// ── Geometry (WGS 84, short distances) ────────────────────────────────────────────────────

const M_PER_DEG_LAT = 111_320;

function toMetres(lat0: number) {
  const mPerDegLon = M_PER_DEG_LAT * Math.cos((lat0 * Math.PI) / 180);
  return (lon: number, lat: number): [number, number] => [lon * mPerDegLon, lat * M_PER_DEG_LAT];
}

/**
 * Nearest point on a set of road segments: the SLK there and how far away it is (m).
 * Each feature has attributes START_SLK/END_SLK and geometry.paths in WGS 84.
 */
export function slkAtPoint(
  features: any[],
  lat: number,
  lon: number
): { slk: number; offsetM: number } | null {
  const xy = toMetres(lat);
  const [px, py] = xy(lon, lat);
  let best: { slk: number; offsetM: number } | null = null;
  for (const f of features) {
    const a = f.attributes || {};
    const path: number[][] | undefined = f.geometry?.paths?.[0];
    if (
      !path ||
      path.length < 2 ||
      typeof a.START_SLK !== 'number' ||
      typeof a.END_SLK !== 'number'
    )
      continue;
    const pts = path.map(([x, y]) => xy(x, y));
    const cum = [0];
    for (let i = 1; i < pts.length; i++)
      cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const total = cum[cum.length - 1];
    if (!total) continue;
    for (let i = 1; i < pts.length; i++) {
      const [x1, y1] = pts[i - 1];
      const [x2, y2] = pts[i];
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len2 = dx * dx + dy * dy;
      if (!len2) continue;
      const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
      const offsetM = Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
      if (!best || offsetM < best.offsetM) {
        const along = (cum[i - 1] + t * Math.sqrt(len2)) / total;
        best = { slk: a.START_SLK + along * (a.END_SLK - a.START_SLK), offsetM };
      }
    }
  }
  return best;
}

/** Point on the road at an SLK (or null if no segment covers it) */
export function pointAtSlk(features: any[], slk: number): { lat: number; lon: number } | null {
  for (const f of features) {
    const a = f.attributes || {};
    const path: number[][] | undefined = f.geometry?.paths?.[0];
    if (!path || path.length < 2 || !(a.START_SLK <= slk && slk <= a.END_SLK)) continue;
    const xy = toMetres(path[0][1]);
    const pts = path.map(([x, y]) => xy(x, y));
    const cum = [0];
    for (let i = 1; i < pts.length; i++)
      cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const range = a.END_SLK - a.START_SLK;
    const target = (range > 0 ? (slk - a.START_SLK) / range : 0) * cum[cum.length - 1];
    for (let i = 1; i < pts.length; i++) {
      if (cum[i] >= target) {
        const seg = cum[i] - cum[i - 1];
        const t = seg ? (target - cum[i - 1]) / seg : 0;
        return {
          lat: path[i - 1][1] + t * (path[i][1] - path[i - 1][1]),
          lon: path[i - 1][0] + t * (path[i][0] - path[i - 1][0]),
        };
      }
    }
  }
  return null;
}

// ── Names ─────────────────────────────────────────────────────────────────────────────────

/** "Great Eastern Hwy" → "GREAT EASTERN HWY" for comparing with the layer's names */
export function normaliseRoadName(name: string): string {
  return name
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, ' ')
    .replace(/\bHIGHWAY\b/g, 'HWY')
    .replace(/\bROAD\b/g, 'RD')
    .replace(/\bSTREET\b/g, 'ST')
    .replace(/\s+/g, ' ')
    .trim();
}

/** The other road(s) at an intersection, as a display name, e.g. "Chester Pass Rd" */
export function crossRoadName(rec: CopyIntersection, refRoadName: string): string {
  const ref = normaliseRoadName(refRoadName);
  const others = rec.roads.filter((r) => normaliseRoadName(r) !== ref);
  // Only the reference road named (e.g. a junction with its own slip lane or old alignment):
  // Main Roads' description says more
  if (!others.length && rec.description) return rec.description;
  const names = others.length && others.length < rec.roads.length ? others : rec.roads;
  const title = (s: string) => s.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
  return names.length ? names.map(title).join(' / ') : rec.description;
}

/**
 * Type of the cross road from INTERSECTION_AUTHORITY ("State : Local" etc.) and the
 * reference road's type: in a State/Local pair the cross road is the other type.
 */
export function crossRoadType(authority: string, refIsState: boolean): string {
  const parts = authority.split(':').map((p) => p.trim().toLowerCase());
  if (parts.length !== 2) return 'Road';
  const states = parts.filter((p) => p === 'state').length;
  if (states === 2) return 'State Road';
  if (states === 0) return 'Local Road';
  return refIsState ? 'Local Road' : 'State Road';
}

// ── TC zone search ────────────────────────────────────────────────────────────────────────

/**
 * Intersections on a road within its TC zone (or signage corridor) from the online layers.
 * Same result shape as findIntersectingRoads; every intersection is returned as an
 * intersection node (the layer has no road numbers for the cross roads).
 */
export async function findIntersectionsFromCopy(
  roadId: string,
  slkStart: number,
  slkEnd: number | undefined,
  range: number
): Promise<TcZoneResult | null> {
  const tcStartSlk = slkStart - range;
  const tcEndSlk = slkEnd !== undefined ? slkEnd + range : slkStart + range;
  const tcMin = Math.min(tcStartSlk, tcEndSlk);
  const tcMax = Math.max(tcStartSlk, tcEndSlk);

  const road = await queryRoadNetwork(
    {
      where: `ROAD = '${roadId.replace(/'/g, "''")}' AND START_SLK < ${tcMax} AND END_SLK > ${tcMin}`,
      outFields: 'ROAD,ROAD_NAME,START_SLK,END_SLK,RA_NAME',
      returnGeometry: 'true',
      outSR: '4326',
      f: 'json',
    },
    ALL_ROADS_URL,
    6000
  );
  const features: any[] = (road.features || []).filter((f: any) => f.geometry?.paths?.length);
  if (!features.length) return null;

  const a0 = features[0].attributes;
  const roadName: string = a0.ROAD_NAME || roadId;

  let minLon = Infinity;
  let minLat = Infinity;
  let maxLon = -Infinity;
  let maxLat = -Infinity;
  for (const f of features)
    for (const [x, y] of f.geometry.paths[0]) {
      minLon = Math.min(minLon, x);
      maxLon = Math.max(maxLon, x);
      minLat = Math.min(minLat, y);
      maxLat = Math.max(maxLat, y);
    }
  const pad = 0.0005; // ~50 m
  const found = await queryIntersectionsCopy({
    minLon: minLon - pad,
    minLat: minLat - pad,
    maxLon: maxLon + pad,
    maxLat: maxLat + pad,
  });

  const refIsState = /^[HM]\d/.test(roadId);
  const nodes: IntersectionNode[] = [];
  for (const rec of found) {
    const at = slkAtPoint(features, rec.lat, rec.lon);
    if (!at || at.offsetM > MAX_OFFSET_M || at.slk < tcMin || at.slk > tcMax) continue;
    nodes.push({
      nodeNo: String(rec.intNo),
      nodeName: crossRoadName(rec, roadName),
      slkOnRefRoad: Math.round(at.slk * 1000) / 1000,
      hasConnectedRoad: false,
      lat: rec.lat,
      lon: rec.lon,
      crossRoadType: crossRoadType(rec.authority, refIsState),
      description: rec.description,
      crashes: rec.crashes,
    });
  }
  nodes.sort((p, q) => p.slkOnRefRoad - q.slkOnRefRoad);

  return {
    referenceRoad: {
      roadId,
      roadName,
      slkStart: Math.min(...features.map((f) => f.attributes.START_SLK)),
      slkEnd: Math.max(...features.map((f) => f.attributes.END_SLK)),
      region: a0.RA_NAME || '',
    },
    tcZone: {
      startSlk: tcStartSlk,
      endSlk: tcEndSlk,
      startCoord: pointAtSlk(features, tcStartSlk),
      endCoord: pointAtSlk(features, tcEndSlk),
    },
    workZone: slkEnd !== undefined ? { startSlk: slkStart, endSlk: slkEnd } : undefined,
    intersectingRoads: [],
    intersectionNodes: nodes,
    source: 'online-copy',
  };
}

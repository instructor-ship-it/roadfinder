import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  groupIntersectionRows,
  crossRoadName,
  crossRoadType,
  slkAtPoint,
  pointAtSlk,
  normaliseRoadName,
} from '../intersections-copy';
import { findIntersectingRoads } from '../mrwa_api';
import { resetMrwaStatus } from '../mrwa-arcgis';

afterEach(() => {
  vi.unstubAllGlobals();
  resetMrwaStatus();
});

// A straight east-west road: SLK 100 at lon 117.000, SLK 101 at lon ~117.0107 (1 km at -31.9)
const LON_PER_KM = 1 / (111.32 * Math.cos((31.9 * Math.PI) / 180));
const road = {
  attributes: {
    ROAD: 'H005',
    ROAD_NAME: 'Great Eastern Hwy',
    START_SLK: 100,
    END_SLK: 101,
    RA_NAME: 'Wheatbelt',
  },
  geometry: {
    paths: [
      [
        [117, -31.9],
        [117 + LON_PER_KM, -31.9],
      ],
    ],
  },
};

// Rows as the online layer returns them: one per road at each intersection
const row = (
  intNo: number,
  roadName: string,
  intRoad: string,
  lon: number,
  lat: number,
  authority: string
) => ({
  attributes: {
    INT_NO: intNo,
    ROAD: roadName,
    INT_ROAD: intRoad,
    INTERSECTION_DESC: `${roadName} & ${intRoad}`,
    INTERSECTION_AUTHORITY: authority,
    LG_NAME: 'Northam (S)',
    REGION_NAME: 'Wheatbelt',
    Crash_Type_Description: 'No Crashes',
  },
  geometry: { x: lon, y: lat },
});
const rows = [
  // On the road at SLK 100.300
  row(1, 'GREAT EASTERN HWY', 'SPENCERS BROOK RD', 117 + 0.3 * LON_PER_KM, -31.9, 'State : Local'),
  row(1, 'SPENCERS BROOK RD', 'GREAT EASTERN HWY', 117 + 0.3 * LON_PER_KM, -31.9, 'State : Local'),
  // On the road at SLK 100.800, a State road
  row(2, 'GREAT EASTERN HWY', 'NORTHAM YORK RD', 117 + 0.8 * LON_PER_KM, -31.9, 'State : State'),
  // 200 m off the road – an intersection of two other roads
  row(3, 'FARM RD', 'BACK RD', 117 + 0.5 * LON_PER_KM, -31.9 + 0.0018, 'Local : Local'),
];

describe('online intersections layer', () => {
  it('groups the per-road rows into one intersection', () => {
    const g = groupIntersectionRows(rows);
    expect(g).toHaveLength(3);
    expect(g[0].roads).toEqual(['GREAT EASTERN HWY', 'SPENCERS BROOK RD']);
    expect(g[0].crashes).toBe('No Crashes');
  });

  it('names the cross road and its type', () => {
    const [first] = groupIntersectionRows(rows);
    expect(crossRoadName(first, 'Great Eastern Highway')).toBe('Spencers Brook Rd');
    expect(normaliseRoadName('Great Eastern Highway')).toBe('GREAT EASTERN HWY');
    expect(crossRoadType('State : Local', true)).toBe('Local Road');
    expect(crossRoadType('State : Local', false)).toBe('State Road');
    expect(crossRoadType('State : State', true)).toBe('State Road');
    expect(crossRoadType('Local : Local', false)).toBe('Local Road');
  });

  it('works out SLK and distance from the road line', () => {
    const at = slkAtPoint([road], -31.9, 117 + 0.3 * LON_PER_KM)!;
    expect(at.slk).toBeCloseTo(100.3, 3);
    expect(at.offsetM).toBeLessThan(1);
    const off = slkAtPoint([road], -31.9 + 0.0018, 117 + 0.5 * LON_PER_KM)!;
    expect(off.offsetM).toBeGreaterThan(150);
    const p = pointAtSlk([road], 100.5)!;
    expect(p.lon).toBeCloseTo(117 + 0.5 * LON_PER_KM, 6);
  });

  it('finds work zone intersections from the online layers when Main Roads is down', async () => {
    const calls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        calls.push(url);
        if (url.includes('gisservices')) throw new Error('timeout');
        if (url.includes('Intersection_Roads_Layer_Info'))
          return new Response(JSON.stringify({ features: rows }));
        return new Response(JSON.stringify({ features: [road] }));
      })
    );
    // Signage corridor ±700 m around SLK 100.5 → 99.8 to 101.2
    const result = await findIntersectingRoads('H005', 100.5, undefined, 0.7);
    expect(result?.source).toBe('online-copy');
    expect(result?.referenceRoad.roadName).toBe('Great Eastern Hwy');
    const nodes = result!.intersectionNodes;
    expect(nodes.map((n) => n.nodeName)).toEqual(['Spencers Brook Rd', 'Northam York Rd']);
    expect(nodes[0].slkOnRefRoad).toBeCloseTo(100.3, 2);
    expect(nodes[0].crossRoadType).toBe('Local Road');
    expect(nodes[1].crossRoadType).toBe('State Road');
    expect(calls.some((u) => u.includes('Intersection_Roads_Layer_Info'))).toBe(true);

    // TC zone ±100 m around SLK 100.5 → only intersections between 100.4 and 100.6: none
    const tc = await findIntersectingRoads('H005', 100.5, undefined, 0.1);
    expect(tc?.intersectionNodes).toHaveLength(0);
  });
});

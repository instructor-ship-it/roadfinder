import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  groupByRoad,
  recordsForRoads,
  downloadSize,
  loadStaticData,
  type DataManifest,
} from '../download-roads';

const manifest: DataManifest = {
  files: {
    'speed-zones.json': 10,
    'rail-crossings.json': 1,
    'regulatory-signs.json': 1,
    'warning-signs.json': 1,
    'pavement-data.json': 1,
    'traffic-data.json': 1,
    'amenities.json': 1,
  },
  regions: [
    { key: 'wheatbelt', region: 'Wheatbelt', label: 'Wheatbelt', bytes: 100, roads: 2 },
    { key: 'metropolitan', region: 'Metropolitan', label: 'Metropolitan', bytes: 1000, roads: 1 },
  ],
};

const files: Record<string, unknown> = {
  'manifest.json': manifest,
  'speed-zones.json': {
    speedZones: [
      { road_id: 'H005', speed_limit: 110 },
      { road_id: 'H005', speed_limit: 80 },
      { road_id: '3060001', speed_limit: 110 },
      { road_id: 'M001', speed_limit: 60 },
    ],
  },
  'rail-crossings.json': { railCrossings: [{ road_id: 'H005' }] },
  'regulatory-signs.json': { regulatorySigns: [] },
  'warning-signs.json': { warningSigns: [{ road_id: 'M001' }] },
  'pavement-data.json': { pavement: [{ road_id: 'H005' }] },
  'traffic-data.json': { traffic: [] },
  'amenities.json': { hospitals: [{}], fuelStations: [], toilets: [] },
  'roads-wheatbelt.json': {
    region: 'Wheatbelt',
    roads: [{ road_id: 'H005' }, { road_id: '3060001' }],
  },
  'roads-metropolitan.json': { region: 'Metropolitan', roads: [{ road_id: 'M001' }] },
};

function serve(missing: string[] = []) {
  const requested: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const name = url.split('/').pop()!;
      requested.push(name);
      if (missing.includes(name) || !(name in files)) {
        return new Response('nope', { status: 404 });
      }
      return new Response(JSON.stringify(files[name]), { status: 200 });
    })
  );
  return requested;
}

afterEach(() => vi.unstubAllGlobals());

describe('grouping records by road', () => {
  it('finds each road’s records without comparing every pair', () => {
    const byRoad = groupByRoad([{ road_id: 'A1' }, { road_id: 'B2' }, { road_id: 'A1' }, {}]);
    expect(recordsForRoads(byRoad, ['A1', 'A1', 'C3'])).toHaveLength(2);
  });

  it('handles Metro-sized data quickly', () => {
    const roads = Array.from({ length: 40000 }, (_, i) => `R${i}`);
    const zones = Array.from({ length: 70000 }, (_, i) => ({ road_id: `R${i % 50000}` }));
    const t = performance.now();
    const out = recordsForRoads(groupByRoad(zones), roads);
    expect(out.length).toBeGreaterThan(50000);
    expect(performance.now() - t).toBeLessThan(1000);
  });
});

describe('offline download', () => {
  it('works out the size of the chosen regions plus the shared files', () => {
    expect(downloadSize(manifest, ['wheatbelt'])).toBe(116);
    expect(downloadSize(manifest, ['wheatbelt', 'metropolitan'])).toBe(1116);
  });

  it('downloads only the chosen regions and gives each its own roads’ data', async () => {
    const requested = serve();
    const stored: Record<string, { roads: number; zones: number; rail: number }> = {};
    const messages: string[] = [];
    const result = await loadStaticData(
      async (region, roads, zones, rail) => {
        stored[region] = { roads: roads.length, zones: zones.length, rail: rail?.length ?? 0 };
      },
      (p) => messages.push(p.message),
      async () => {},
      async () => {},
      async () => {},
      ['wheatbelt']
    );
    expect(requested).not.toContain('roads-metropolitan.json');
    expect(stored).toEqual({ Wheatbelt: { roads: 2, zones: 3, rail: 1 } });
    expect(result.regions).toEqual(['Wheatbelt']);
    expect([...result.roadIds].sort()).toEqual(['3060001', 'H005']);
    expect(result.totalAmenities).toBe(1);
    expect(messages.some((m) => /Step \d+ of \d+/.test(m))).toBe(true);
  });

  it('stops with an error, storing nothing more, if a region file fails', async () => {
    serve(['roads-wheatbelt.json']);
    const store = vi.fn(async () => {});
    await expect(
      loadStaticData(store, undefined, undefined, undefined, undefined, ['wheatbelt'])
    ).rejects.toThrow(/Wheatbelt/);
    expect(store).not.toHaveBeenCalled();
  });

  it('stops if the speed zones fail, but carries on without optional files', async () => {
    serve(['speed-zones.json']);
    await expect(
      loadStaticData(async () => {}, undefined, undefined, undefined, undefined, ['wheatbelt'])
    ).rejects.toThrow(/speed zones/);

    serve(['pavement-data.json', 'amenities.json']);
    const result = await loadStaticData(
      async () => {},
      undefined,
      undefined,
      undefined,
      undefined,
      ['wheatbelt']
    );
    expect(result.totalRoads).toBe(2);
    expect(result.totalPavement).toBe(0);
  });
});

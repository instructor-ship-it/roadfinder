import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  queryRoadNetwork,
  queryMrwa,
  regionForRoad,
  resetMrwaStatus,
  ALL_ROADS_URL,
  MRWA_LAYERS,
} from '../mrwa-arcgis';

afterEach(() => {
  vi.unstubAllGlobals();
  resetMrwaStatus();
});

const segment = (road: string, start: number, end: number) => ({
  attributes: { ROAD: road, ROAD_NAME: 'Test Rd', START_SLK: start, END_SLK: end },
  geometry: {
    paths: [
      [
        [116, -31.9],
        [116.01, -31.9],
      ],
    ],
  },
});

describe('Main Roads map service fallbacks', () => {
  it('fills region and local government from the offline road data', () => {
    // H005 Great Eastern Hwy crosses three regions
    expect(regionForRoad('H005', 10).region).toBe('Metropolitan');
    expect(regionForRoad('H005', 100).region).toBe('Wheatbelt');
    expect(regionForRoad('H005', 400).region).toBe('Goldfields - Esperance');
    expect(regionForRoad('NO-SUCH-ROAD').region).toBeNull();
  });

  it('answers a GPS-style area query from the copy, with region filled in', async () => {
    const calls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        calls.push(url);
        if (url.includes('gisservices')) throw new Error('timeout');
        return new Response(JSON.stringify({ features: [segment('H005', 100, 101)] }));
      })
    );
    const result = await queryRoadNetwork(
      {
        geometry: '116,-31.91,116.02,-31.89',
        geometryType: 'esriGeometryEnvelope',
        outFields: 'ROAD,ROAD_NAME,START_SLK,END_SLK,RA_NAME,LG_NAME,CWY,NETWORK_TYPE',
        returnGeometry: 'true',
        f: 'json',
      },
      ALL_ROADS_URL
    );
    expect(result.fromCopy).toBe(true);
    expect(result.features[0].attributes.RA_NAME).toBe('Wheatbelt');
    expect(result.features[0].attributes.LG_NAME).toBeTruthy();
    const copy = new URL(calls[1]);
    expect(copy.searchParams.get('inSR')).toBe('4326');
    expect(copy.searchParams.get('outFields')).not.toMatch(/RA_NAME|LG_NAME/);
    expect(copy.searchParams.get('where')).toBe("CWY <> 'Right'");
  });

  it("can't fall back for a query that filters on region", async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('timeout');
      })
    );
    await expect(
      queryRoadNetwork({ where: "RA_NAME = 'Wheatbelt'", outFields: 'ROAD', f: 'json' })
    ).rejects.toThrow();
  });

  it("skips Main Roads' server for a while after it fails", async () => {
    const fetchMock = vi.fn(async () => {
      throw new Error('timeout');
    });
    vi.stubGlobal('fetch', fetchMock);
    const layer = `${MRWA_LAYERS}/6/query`;
    await expect(queryMrwa(layer, { f: 'json' })).rejects.toThrow();
    await expect(queryMrwa(layer, { f: 'json' })).rejects.toThrow('unavailable');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

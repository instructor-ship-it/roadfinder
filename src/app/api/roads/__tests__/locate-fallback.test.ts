import { describe, it, expect, vi, afterEach } from 'vitest';
import { GET } from '../route';
import { resetMrwaStatus } from '@/lib/mrwa-arcgis';

// One segment of H005 as Main Roads' ArcGIS Online copy returns it ([lon, lat] paths)
const COPY_RESPONSE = {
  features: [
    {
      attributes: { ROAD: 'H005', ROAD_NAME: 'Great Eastern Hwy', START_SLK: 10, END_SLK: 11 },
      geometry: {
        paths: [
          [
            [115.96, -31.91],
            [115.97, -31.9],
          ],
        ],
      },
    },
  ],
};

afterEach(() => {
  vi.unstubAllGlobals();
  resetMrwaStatus();
});

describe('/api/roads locate', () => {
  it("uses Main Roads' ArcGIS Online copy when their map server fails", async () => {
    const calls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        calls.push(url);
        if (url.includes('gisservices.mainroads.wa.gov.au')) throw new Error('connect timeout');
        return new Response(JSON.stringify(COPY_RESPONSE), { status: 200 });
      })
    );
    const res = await GET(new Request('http://x/api/roads?action=locate&road_id=H005&slk=10.5'));
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.latitude).toBeCloseTo(-31.905, 3);
    expect(data.longitude).toBeCloseTo(115.965, 3);
    const copyCall = calls.find((u) => u.includes('services2.arcgis.com'))!;
    expect(copyCall).toBeTruthy();
    const where = new URL(copyCall).searchParams.get('where')!;
    expect(where).toContain("NETWORK_TYPE = 'State Road'");
    expect(new URL(copyCall).searchParams.get('outFields')).not.toContain('RA_NAME');
  });

  it("still uses Main Roads' own server when it answers", async () => {
    const calls: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        calls.push(url);
        return new Response(JSON.stringify(COPY_RESPONSE), { status: 200 });
      })
    );
    const res = await GET(new Request('http://x/api/roads?action=locate&road_id=H005&slk=10.5'));
    expect(res.status).toBe(200);
    expect(calls.every((u) => u.includes('gisservices.mainroads.wa.gov.au'))).toBe(true);
  });
});

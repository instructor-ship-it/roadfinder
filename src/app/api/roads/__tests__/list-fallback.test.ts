import { describe, it, expect, vi, afterEach } from 'vitest';
import { GET } from '../route';
import { resetMrwaStatus, stateRoadsInRegion } from '@/lib/mrwa-arcgis';

afterEach(() => {
  vi.unstubAllGlobals();
  resetMrwaStatus();
});

describe('/api/roads list', () => {
  it("lists a region's State roads from the app's own data when Main Roads is down", async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('connect timeout');
      })
    );
    const res = await GET(new Request('http://x/api/roads?action=list&region=Wheatbelt'));
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.source).toBe('offline');
    const h005 = data.roads.find((r: any) => r.road_id === 'H005');
    // Great Eastern Hwy runs through the Wheatbelt between SLK 56.36 and 366.08
    expect(h005).toMatchObject({ road_name: 'Great Eastern Hwy', region: 'Wheatbelt' });
    expect(h005.min_slk).toBeCloseTo(56.36, 2);
    expect(h005.max_slk).toBeCloseTo(366.08, 2);
    expect(data.roads.every((r: any) => /^[HM]/.test(r.road_id))).toBe(true);
  });

  it('knows every region', () => {
    for (const region of ['Metropolitan', 'Wheatbelt', 'Goldfields - Esperance', 'Kimberley'])
      expect(stateRoadsInRegion(region).length).toBeGreaterThan(5);
    expect(stateRoadsInRegion('Nowhere')).toEqual([]);
  });
});

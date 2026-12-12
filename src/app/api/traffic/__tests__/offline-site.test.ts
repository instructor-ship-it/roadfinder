import { describe, it, expect, vi, afterEach } from 'vitest';
import { GET } from '../route';
import { resetMrwaStatus } from '@/lib/mrwa-arcgis';

afterEach(() => {
  vi.unstubAllGlobals();
  resetMrwaStatus();
});

describe('/api/traffic offline count site', () => {
  it("picks a count site in the work zone's shire, not the first site on the road", async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('connect timeout');
      })
    );
    // H005 Great Eastern Hwy at SLK 100 is in the Shire of Northam (Wheatbelt)
    const res = await GET(
      new Request('http://x/api/traffic?road_id=H005&lat=-31.631&lon=116.7105&slk=100')
    );
    const data = await res.json();
    expect(data.offline).toBe(true);
    expect(data.source).toMatch(/shire: Northam/);
    expect(data.nearest_sites.every((s: any) => s.local_government === 'Northam')).toBe(true);
    // Not the Perth count west of Kalamunda Rd (16,629)
    expect(data.aadt).not.toBe(16629);
    expect(data.aadt).toBeLessThan(10000);
  });
});

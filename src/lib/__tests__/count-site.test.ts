import { describe, it, expect } from 'vitest';
import { countYearEnd, describeCountSite } from '../count-site';
import { parseSiteLocation, locateSite, direction } from '../traffic-sites';

const NOW = new Date('2026-12-12');

describe('count site description', () => {
  it('reads traffic years', () => {
    expect(countYearEnd('2024/25')).toBe(2025);
    expect(countYearEnd('1999/00')).toBe(2000);
    expect(countYearEnd('2023')).toBe(2023);
  });

  it('says where the count was taken and how far away', () => {
    const d = describeCountSite(
      {
        aadt_year: '2024/25',
        count_site: {
          location: 'East of Berry Brow Rd',
          year: '2024/25',
          distance_km: 2.4,
          direction: 'west',
          located: true,
          matched_by: null,
        },
      },
      NOW
    )!;
    expect(d.text).toBe('East of Berry Brow Rd – 2.4 km west of work zone (2024/25)');
    expect(d.warnings).toEqual([]);
  });

  it('warns when the count is far away, old or not located', () => {
    const far = describeCountSite(
      {
        aadt_year: '2020/21',
        count_site: {
          location: 'East of Leeming Rd',
          year: '2020/21',
          distance_km: 12.3,
          direction: 'east',
          located: true,
          matched_by: null,
        },
      },
      NOW
    )!;
    expect(far.warnings.join(' ')).toMatch(/12.3 km/);
    expect(far.warnings.join(' ')).toMatch(/2020\/21/);
    const unknown = describeCountSite(
      {
        aadt_year: '2024/25',
        count_site: {
          location: 'East of Berry Brow Rd',
          year: '2024/25',
          distance_km: null,
          direction: null,
          located: false,
          matched_by: 'shire: Northam',
        },
      },
      NOW
    )!;
    expect(unknown.text).toMatch(/distance unknown \(matched by shire: Northam\)/);
    expect(unknown.warnings[0]).toMatch(/location unknown/);
  });
});

describe('placing count sites', () => {
  it('reads the cross road from the description', () => {
    expect(parseSiteLocation('East of Berry Brow Rd')).toEqual({
      side: 'East',
      crossRoad: 'Berry Brow Rd',
    });
    expect(parseSiteLocation('West of Kalamunda Rd')?.crossRoad).toBe('Kalamunda Rd');
    expect(parseSiteLocation('Somewhere')).toBeNull();
  });

  it('places the site at the nearest matching intersection', () => {
    const points = [
      { crossRoad: 'BERRY BROW RD', lat: -31.64, lon: 116.68 },
      { crossRoad: 'LINLEY VALLEY RD', lat: -31.62, lon: 116.75 },
      { crossRoad: 'BERRY BROW RD', lat: -31.9, lon: 116.0 }, // same name, far away
    ];
    const at = locateSite('East of Berry Brow Rd', points, { lat: -31.631, lon: 116.7105 });
    expect(at).toMatchObject({ lat: -31.64, lon: 116.68 });
    expect(locateSite('East of Nowhere Rd', points, { lat: -31.631, lon: 116.7105 })).toBeNull();
    expect(direction(-31.631, 116.7105, -31.64, 116.68)).toBe('west');
  });
});

import { heavyAdjustedVphForLanes, getShuttleFlowLength } from '../traffic-calculations';

describe('heavy vehicles (CoP 6.11)', () => {
  it('lowers the lane limits, not the traffic', () => {
    // 900 vph one direction with 26% heavy: compared as 1125 against the 1000 limit → 2 lanes needed
    expect(heavyAdjustedVphForLanes(900, 26)).toBe(1125);
    expect(heavyAdjustedVphForLanes(900, 8)).toBe(900);
  });
  it('uses the actual volume for shuttle length (Table 15)', () => {
    expect(getShuttleFlowLength(678).length).toBe('100m');
  });
});

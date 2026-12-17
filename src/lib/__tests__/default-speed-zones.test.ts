import { describe, it, expect } from 'vitest';
import { correctDefaultZones, DEFAULT_ZONE_NOTE } from '../default-speed-zones';
import { parseSpeed } from '../sign-spacing';
import { parseMrwaSpeed } from '../mrwa-speed';

const zone = (start: number, end: number, speed: number, isDefault = false) => ({
  road_id: 'R1',
  road_name: 'Test Rd',
  start_slk: start,
  end_slk: end,
  speed_limit: speed,
  carriageway: 'Single',
  ...(isDefault ? { is_default: true } : {}),
});

describe('Main Roads default speed zones', () => {
  it('reads the default text as a default zone, not 50', () => {
    expect(
      parseMrwaSpeed('50km/h applies in built up areas or 110km/h outside built up areas')
    ).toEqual({ speed: 110, isDefault: true });
  });

  it('a default zone between 110 zones is 110', () => {
    const out = correctDefaultZones([zone(0, 5, 110), zone(5, 20, 110, true), zone(20, 30, 110)]);
    expect(out[1].speed_limit).toBe(110);
    expect(out[1].is_default).toBe(true);
  });

  it('a default zone among town zones is 50', () => {
    const out = correctDefaultZones([zone(0, 1, 60), zone(1, 2, 110, true), zone(2, 3, 50)]);
    expect(out[1].speed_limit).toBe(50);
  });

  it('a road that is all default zones uses 110 and stays flagged', () => {
    const out = correctDefaultZones([zone(0, 3, 110, true)]);
    expect(out[0].speed_limit).toBe(110);
    expect(out[0].is_default).toBe(true);
  });

  it('never drops straight from 90+ to a 50 default', () => {
    const out = correctDefaultZones([
      zone(0, 1, 100),
      zone(1, 2, 110, true),
      zone(2, 3, 60),
      zone(3, 4, 50),
    ]);
    expect(out[1].speed_limit).toBe(110);
  });

  it('signed zones are left alone', () => {
    const out = correctDefaultZones([zone(0, 1, 80), zone(1, 2, 60)]);
    expect(out.map((z) => z.speed_limit)).toEqual([80, 60]);
  });

  it('the labelled speed text still reads as the number', () => {
    expect(parseSpeed(`110km/h (${DEFAULT_ZONE_NOTE})`)).toBe(110);
    expect(parseSpeed(`50km/h (${DEFAULT_ZONE_NOTE})`)).toBe(50);
  });
});

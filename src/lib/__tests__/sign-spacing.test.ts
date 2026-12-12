import { describe, it, expect } from 'vitest';
import {
  parseSpeed,
  advanceSignSpacing,
  reduceSpeedSignSpacing,
  reduceSpeedSignNeeded,
  controlPointWarningSpacing,
  endOfQueueSpacing,
  speedLimitPlacements,
  TABLE_6,
} from '../sign-spacing';

// Every expected value here was read from the document page. Change only after re-reading it.

describe('sign spacing – values from the standards', () => {
  it('parses speeds the way the app receives them', () => {
    expect(parseSpeed('110km/h')).toBe(110);
    expect(parseSpeed('60 km/h')).toBe(60);
    expect(parseSpeed(80)).toBe(80);
    expect(parseSpeed('Unknown')).toBeNull();
    expect(parseSpeed(null)).toBeNull();
  });

  it('AGTTM Part 3 Table 2.2 (p13): ≤55 → 15, 56–65 → 45, ≥66 → speed', () => {
    expect(advanceSignSpacing(40)).toBe(15);
    expect(advanceSignSpacing(50)).toBe(15);
    expect(advanceSignSpacing(60)).toBe(45);
    expect(advanceSignSpacing(70)).toBe(70);
    expect(advanceSignSpacing(110)).toBe(110);
  });

  it('MRWA CoP Table 4 (p44): 60 or less → 25, 70–110 → half the speed', () => {
    expect(reduceSpeedSignSpacing(60)).toBe(25);
    expect(reduceSpeedSignSpacing(70)).toBe(35);
    expect(reduceSpeedSignSpacing(110)).toBe(55);
    // 6.1.2: posted speed over 60 and reducing by 30 or more
    expect(reduceSpeedSignNeeded(110, 80)).toBe(true);
    expect(reduceSpeedSignNeeded(90, 60)).toBe(true);
    expect(reduceSpeedSignNeeded(80, 60)).toBe(false);
    expect(reduceSpeedSignNeeded(60, 40)).toBe(false);
  });

  it('MRWA CoP Table 10 (p65): 50 or less → 30, 60 → 45, 70 or more → speed', () => {
    expect(controlPointWarningSpacing(50)).toBe(30);
    expect(controlPointWarningSpacing(60)).toBe(45);
    expect(controlPointWarningSpacing(70)).toBe(70);
    expect(controlPointWarningSpacing(100)).toBe(100);
  });

  it('MRWA CoP Table 12 (p67): 50 or less → 30, 60 → 90, 70 or more → twice the speed', () => {
    expect(endOfQueueSpacing(50)).toBe(30);
    expect(endOfQueueSpacing(60)).toBe(90);
    expect(endOfQueueSpacing(70)).toBe(140);
    expect(endOfQueueSpacing(110)).toBe(220);
  });

  it('MRWA CoP Table 6 (p60): every row', () => {
    expect(TABLE_6).toHaveLength(14);
    const row = (a: number, w: number) => speedLimitPlacements(a).find((r) => r.worksSpeed === w)!;
    expect(row(110, 80)).toMatchObject({ buffer80: false, l1: null, l2: null, l3: 220 });
    expect(row(110, 60)).toMatchObject({ buffer80: true, l1: 300, l2: null, l3: 160 });
    expect(row(110, 40)).toMatchObject({ buffer80: true, l1: 300, l2: 200, l3: 90 });
    expect(row(100, 80)).toMatchObject({ buffer80: false, l1: null, l2: null, l3: 200 });
    expect(row(100, 60)).toMatchObject({ buffer80: true, l1: 300, l2: null, l3: 160 });
    expect(row(100, 40)).toMatchObject({ buffer80: true, l1: 300, l2: 200, l3: 90 });
    expect(row(90, 80)).toMatchObject({ buffer80: false, l1: null, l2: null, l3: 180 });
    expect(row(90, 60)).toMatchObject({ buffer80: false, l1: null, l2: null, l3: 180 });
    expect(row(90, 40)).toMatchObject({ buffer80: false, l1: null, l2: 200, l3: 90 });
    expect(row(80, 60)).toMatchObject({ buffer80: false, l1: null, l2: null, l3: 160 });
    expect(row(80, 40)).toMatchObject({ buffer80: false, l1: null, l2: 200, l3: 90 });
    expect(row(70, 60)).toMatchObject({ buffer80: false, l1: null, l2: null, l3: 70 });
    expect(row(70, 40)).toMatchObject({ buffer80: false, l1: null, l2: null, l3: 70 });
    expect(row(60, 40)).toMatchObject({ buffer80: false, l1: null, l2: null, l3: 45 });
    expect(speedLimitPlacements(50)).toEqual([]);
  });
});

import { siteContextFor } from '../site-context';

describe('Ask about this site – site details', () => {
  it('describes the work zone in one line', () => {
    const text = siteContextFor({
      road_id: 'H005',
      road_name: 'Great Eastern Hwy',
      network_type: 'State Road',
      carriageway: 'Single',
      work_zone: { start_slk: 10.4, end_slk: 10.6 },
      speed_zones: {
        approach_start: '110km/h',
        work_zone_start: '110km/h',
        work_zone_end: '110km/h',
        approach_end: 'Unknown',
      },
      pavement: { lanes: 2 },
    });
    expect(text).toBe(
      'Great Eastern Hwy (H005), SLK 10.40–10.60; State Road; single carriageway; 2 lanes; posted speed: True Left approach 110 km/h, at the work zone 110 km/h'
    );
  });
});

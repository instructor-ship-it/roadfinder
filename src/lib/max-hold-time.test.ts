import { describe, it, expect } from 'vitest';
import {
  calculateMaxHoldTime,
  PREPARE_TO_STOP_DISTANCE_M,
  ADV_QUEUE_WARNING_DISTANCE_M,
} from './max-hold-time';

describe('calculateMaxHoldTime', () => {
  it('should return null for zero VPH', () => {
    expect(calculateMaxHoldTime(0, 10)).toBeNull();
  });

  it('should return null for negative VPH', () => {
    expect(calculateMaxHoldTime(-5, 10)).toBeNull();
  });

  // Queue space per vehicle: MRWA CoP Table 11 length + 3 m gap → car 8.5 m, truck 22 m
  it('should calculate H005 example: 100 VPH/direction, 28.8% heavy', () => {
    const result = calculateMaxHoldTime(100, 28.8);
    expect(result).not.toBeNull();
    // (100/60) × (0.712 × 8.5 + 0.288 × 22) = 1.667 × 12.388 = 20.65 m/min → 100 / 20.65 ≈ 4.8 min
    expect(result!.queueGrowthRate).toBeCloseTo(20.6, 0);
    expect(result!.maxHoldTimeMinutes).toBeCloseTo(4.8, 1);
    expect(result!.recommendedStopMinutes).toBe(2);
    expect(result!.vphPerDirection).toBe(100);
    expect(result!.heavyPercent).toBe(28.8);
  });

  it('should calculate with 0% heavy vehicles (pure light)', () => {
    const result = calculateMaxHoldTime(200, 0);
    // (200/60) × 8.5 = 28.3 m/min → 3.5 min
    expect(result!.queueGrowthRate).toBeCloseTo(28.3, 1);
    expect(result!.maxHoldTimeMinutes).toBeCloseTo(3.5, 1);
    expect(result!.recommendedStopMinutes).toBe(2);
  });

  it('counts triple road trains as 56.5 m (53.5 m + 3 m)', () => {
    const trucks = calculateMaxHoldTime(100, 28.8)!;
    const triples = calculateMaxHoldTime(100, 28.8, 'triple')!;
    // (100/60) × (0.712 × 8.5 + 0.288 × 56.5) = 37.2 m/min → 2.7 min
    expect(triples.heavyVehicleLengthM).toBe(56.5);
    expect(triples.queueGrowthRate).toBeCloseTo(37.2, 1);
    expect(triples.maxHoldTimeMinutes).toBeLessThan(trucks.maxHoldTimeMinutes);
  });

  it('should calculate with 100% heavy vehicles (pure heavy)', () => {
    const result = calculateMaxHoldTime(200, 100);
    expect(result).not.toBeNull();

    // Queue growth rate = (200/60) * ((0/100 * 6.0) + (100/100 * 20.0))
    // = 3.333 * 20.0 = 66.67 m/min
    // Max hold = 100 / 66.67 = 1.5 min
    expect(result!.maxHoldTimeMinutes).toBeLessThanOrEqual(2);
    expect(result!.recommendedStopMinutes).toBe(2);
  });

  it('should flag belowMinimum when max hold < 2 minutes', () => {
    // Very high volume: 500 VPH/direction, 100% heavy
    // Queue growth = (500/60) * 20.0 = 166.67 m/min
    // Max hold = 100 / 166.67 ≈ 0.6 min → below minimum
    const result = calculateMaxHoldTime(500, 100);
    expect(result).not.toBeNull();
    expect(result!.maxHoldTimeMinutes).toBeLessThan(2);
    expect(result!.belowMinimum).toBe(true);
    expect(result!.recommendedStopMinutes).toBe(2); // still shows minimum bracket
  });

  it('should not flag belowMinimum when max hold >= 2 minutes', () => {
    const result = calculateMaxHoldTime(100, 28.8);
    expect(result).not.toBeNull();
    expect(result!.maxHoldTimeMinutes).toBeGreaterThanOrEqual(2);
    expect(result!.belowMinimum).toBe(false);
  });

  it('should select correct recommended stop bracket for high volume', () => {
    // Low volume: 30 VPH/direction, 10% heavy
    // Queue growth = (30/60) * ((90/100 * 6.0) + (10/100 * 20.0))
    // = 0.5 * (5.4 + 2.0) = 0.5 * 7.4 = 3.7 m/min
    // Max hold = 100 / 3.7 ≈ 27 min → recommended = 10
    const result = calculateMaxHoldTime(30, 10);
    expect(result).not.toBeNull();
    expect(result!.recommendedStopMinutes).toBe(10);
  });

  it('should select 2min bracket for very high volume', () => {
    // High volume: 500 VPH/direction, 10% heavy
    // Queue growth = (500/60) * ((90/100 * 6.0) + (10/100 * 20.0))
    // = 8.333 * (5.4 + 2.0) = 8.333 * 7.4 = 61.67 m/min
    // Max hold = 100 / 61.67 ≈ 1.62 min → recommended = 2
    const result = calculateMaxHoldTime(500, 10);
    expect(result).not.toBeNull();
    expect(result!.recommendedStopMinutes).toBe(2);
    expect(result!.maxHoldTimeMinutes).toBeLessThanOrEqual(2);
  });

  it('should select 5min bracket for medium-high volume', () => {
    // 120 VPH/direction, 10% heavy
    // Queue growth = (120/60) × (0.9 × 8.5 + 0.1 × 22) = 2 × 9.85 = 19.7 m/min
    // Max hold = 100 / 19.7 ≈ 5.1 min → recommended = 5
    const result = calculateMaxHoldTime(120, 10);
    expect(result).not.toBeNull();
    expect(result!.recommendedStopMinutes).toBe(5);
  });

  it('should use correct vehicle lengths', () => {
    const result = calculateMaxHoldTime(100, 50);
    expect(result).not.toBeNull();
    expect(result!.lightVehicleLengthM).toBe(8.5);
    expect(result!.heavyVehicleLengthM).toBe(22);
  });

  it('should export correct sign distance constants', () => {
    expect(PREPARE_TO_STOP_DISTANCE_M).toBe(100);
    expect(ADV_QUEUE_WARNING_DISTANCE_M).toBe(300);
  });
});

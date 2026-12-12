// Maximum Hold Time Calculator
// Calculates the maximum safe hold time for traffic control based on queue growth rate.
// Used to determine how long traffic can be held before the queue reaches
// the "Prepare to Stop" sign position (100m behind TC).

// Standard sign distances from TC (hard-coded)
export const PREPARE_TO_STOP_DISTANCE_M = 100;
export const ADV_QUEUE_WARNING_DISTANCE_M = 300;

import {
  CAR_LENGTH_M,
  QUEUE_GAP_M,
  heavyVehicleLengthM,
  type HeavyVehicleType,
} from './heavy-vehicles';

// Vehicle space in a queue: MRWA CoP 6.8.2 Table 11 length + 3 m between vehicles
// (car 5.5 + 3 = 8.5 m; truck 19 + 3 = 22 m; triple road train 53.5 + 3 = 56.5 m).
// Before Dec 2026 the app used 6 m and 20 m, which understated queues by about 30%.
const LIGHT_VEHICLE_LENGTH_M = CAR_LENGTH_M + QUEUE_GAP_M;

export interface MaxHoldTimeResult {
  maxHoldTimeMinutes: number;
  recommendedStopMinutes: number;
  queueGrowthRate: number; // metres per minute
  queueAtRecommendedStop: number; // metres
  vphPerDirection: number;
  heavyPercent: number;
  lightVehicleLengthM: number;
  heavyVehicleLengthM: number;
  belowMinimum: boolean; // true when max hold < minimum 2-min bracket
}

export function calculateMaxHoldTime(
  vphPerDirection: number,
  heavyPercent: number,
  heavyType: HeavyVehicleType = 'truck'
): MaxHoldTimeResult | null {
  if (vphPerDirection <= 0) return null;
  const HEAVY_VEHICLE_LENGTH_M = heavyVehicleLengthM(heavyType) + QUEUE_GAP_M;

  const lightPct = (100 - heavyPercent) / 100;
  const heavyPct = heavyPercent / 100;

  const avgVehicleLength = lightPct * LIGHT_VEHICLE_LENGTH_M + heavyPct * HEAVY_VEHICLE_LENGTH_M;
  const arrivalRatePerMin = vphPerDirection / 60;
  const queueGrowthRate = arrivalRatePerMin * avgVehicleLength;

  const maxHoldTimeMinutes = PREPARE_TO_STOP_DISTANCE_M / queueGrowthRate;

  // Recommended stop: round down to nearest standard bracket
  // Minimum practical stop is 2 minutes (MRWA guideline)
  let recommendedStopMinutes: number;
  let belowMinimum = false;
  if (maxHoldTimeMinutes <= 2) {
    // Max hold doesn't even reach minimum 2-min bracket
    // Still show 2 min as the minimum bracket, but flag as below minimum
    recommendedStopMinutes = 2;
    belowMinimum = true;
  } else if (maxHoldTimeMinutes <= 5) {
    recommendedStopMinutes = 2; // If can't safely do 5, use 2
  } else if (maxHoldTimeMinutes <= 10) {
    recommendedStopMinutes = 5;
  } else {
    recommendedStopMinutes = 10;
  }

  const queueAtRecommendedStop = Math.round(queueGrowthRate * recommendedStopMinutes);

  return {
    maxHoldTimeMinutes: Math.round(maxHoldTimeMinutes * 10) / 10,
    recommendedStopMinutes,
    queueGrowthRate: Math.round(queueGrowthRate * 10) / 10,
    queueAtRecommendedStop,
    vphPerDirection,
    heavyPercent,
    lightVehicleLengthM: LIGHT_VEHICLE_LENGTH_M,
    heavyVehicleLengthM: HEAVY_VEHICLE_LENGTH_M,
    belowMinimum,
  };
}

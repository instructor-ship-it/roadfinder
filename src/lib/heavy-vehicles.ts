/**
 * Heavy vehicle lengths for queue estimates – MRWA Code of Practice section 6.8.2, Table 11
 * ("Approximate vehicle lengths"), with the 3 m space between vehicles the Code adds.
 */

export const QUEUE_GAP_M = 3;
export const CAR_LENGTH_M = 5.5;

export type HeavyVehicleType = 'truck' | 'rav' | 'road-train' | 'triple' | 'quad';

export const HEAVY_VEHICLE_TYPES: { value: HeavyVehicleType; label: string; lengthM: number }[] = [
  { value: 'truck', label: 'Trucks / buses (19 m)', lengthM: 19 },
  { value: 'rav', label: 'RAV 2–4 (27.5 m)', lengthM: 27.5 },
  { value: 'road-train', label: 'Road trains / B-doubles (36.5 m)', lengthM: 36.5 },
  { value: 'triple', label: 'Triple road trains (53.5 m)', lengthM: 53.5 },
  { value: 'quad', label: 'Quad road trains (60 m)', lengthM: 60 },
];

export function heavyVehicleLengthM(type: HeavyVehicleType): number {
  return HEAVY_VEHICLE_TYPES.find((t) => t.value === type)?.lengthM ?? 19;
}

/**
 * Known stretches where long combinations run, so the app can default to them and warn.
 * 53.5 m triple road train trial on Great Northern Hwy between Muchea and Wubin, extended
 * until 31 Dec 2026 (WA Government media statement, 31 Jul 2026). SLKs worked out from the
 * app's road data (Muchea ≈ SLK 33.7–37, Wubin ≈ SLK 254) with a margin – confirmed by John.
 */
export const LONG_VEHICLE_ROUTES: {
  roadId: string;
  fromSlk: number;
  toSlk: number;
  type: HeavyVehicleType;
  until: string; // ISO date, inclusive
  note: string;
}[] = [
  {
    roadId: 'H006',
    fromSlk: 30,
    toSlk: 256,
    type: 'triple',
    until: '2026-12-31',
    note: '53.5 m triple road train trial, Muchea to Wubin (until 31 Dec 2026)',
  },
];

export function longVehicleRoute(roadId: string, slk: number, now: Date = new Date()) {
  const today = now.toISOString().slice(0, 10);
  return (
    LONG_VEHICLE_ROUTES.find(
      (r) => r.roadId === roadId && slk >= r.fromSlk && slk <= r.toSlk && today <= r.until
    ) || null
  );
}

const KEY = (roadId: string) => `heavy_vehicle_type_${roadId}`;

/** The choice saved on this phone for a road, else the known route's type, else trucks */
export function heavyTypeFor(roadId: string, slk: number): HeavyVehicleType {
  try {
    const saved = localStorage.getItem(KEY(roadId)) as HeavyVehicleType | null;
    if (saved && HEAVY_VEHICLE_TYPES.some((t) => t.value === saved)) return saved;
  } catch {
    // no storage
  }
  return longVehicleRoute(roadId, slk)?.type ?? 'truck';
}

export function saveHeavyType(roadId: string, type: HeavyVehicleType): void {
  try {
    localStorage.setItem(KEY(roadId), type);
    window.dispatchEvent(new CustomEvent('heavy-vehicle-type', { detail: { roadId, type } }));
  } catch {
    // no storage
  }
}

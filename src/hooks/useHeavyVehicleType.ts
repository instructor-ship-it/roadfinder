'use client';

import { useEffect, useState } from 'react';
import {
  heavyTypeFor,
  longVehicleRoute,
  saveHeavyType,
  type HeavyVehicleType,
} from '@/lib/heavy-vehicles';

/**
 * Main heavy vehicle type on a road (for queue lengths): saved per road on this phone,
 * defaulting to a known long-vehicle route (e.g. the H006 triples trial), else trucks.
 * Kept in step between the Pre-start plan and the Traffic section.
 */
export function useHeavyVehicleType(roadId: string, slk: number) {
  const [type, setType] = useState<HeavyVehicleType>('truck');

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the saved choice on this phone
    setType(heavyTypeFor(roadId, slk));
    const onChange = (e: Event) => {
      const d = (e as CustomEvent).detail;
      if (d?.roadId === roadId) setType(d.type);
    };
    window.addEventListener('heavy-vehicle-type', onChange);
    return () => window.removeEventListener('heavy-vehicle-type', onChange);
  }, [roadId, slk]);

  return {
    type,
    setType: (t: HeavyVehicleType) => saveHeavyType(roadId, t),
    route: roadId ? longVehicleRoute(roadId, slk) : null,
  };
}

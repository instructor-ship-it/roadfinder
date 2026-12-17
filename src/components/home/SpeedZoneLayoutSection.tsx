'use client';

import { useMemo, useState } from 'react';
import SpeedZoneLayout from '@/components/SpeedZoneLayout';
import { getSpeedZoneSource } from '@/lib/offline-db';
import type { SignageItem, ParsedSpeedZone } from '@/lib/offline-db';
import { speedZoneSourceNote } from '@/lib/mrwa-speed';
import { DEFAULT_ZONES_IN_VIEW } from '@/lib/default-speed-zones';

interface SpeedZoneLayoutSectionProps {
  roadId?: string;
  workZoneStart: number;
  workZoneEnd: number;
  signageCorridor: SignageItem[];
  speedZones: ParsedSpeedZone[];
  intersections: Array<{ name: string; slk: number; roadType: string }>;
  corridorMargin: number;
  defaultExpanded?: boolean;
}

export function SpeedZoneLayoutSection({
  roadId,
  workZoneStart,
  workZoneEnd,
  signageCorridor,
  speedZones,
  intersections,
  corridorMargin,
  defaultExpanded = true,
}: SpeedZoneLayoutSectionProps) {
  const [showSpeedZoneLayout, setShowSpeedZoneLayout] = useState(defaultExpanded);
  // Where the speed zones came from (set by the lookup that produced speedZones)
  const sourceNote = useMemo(() => {
    const source = roadId ? getSpeedZoneSource(roadId) : null;
    const note = source ? speedZoneSourceNote(source.origin, source.dataDate) : null;
    const hasDefault = speedZones.some((z) => z.is_default);
    return [note, hasDefault ? DEFAULT_ZONES_IN_VIEW : null].filter(Boolean).join(' ') || null;
  }, [roadId, speedZones]);

  return (
    <div className="bg-gray-800 rounded-lg">
      <button
        onClick={() => setShowSpeedZoneLayout(!showSpeedZoneLayout)}
        className="w-full p-4 flex items-center justify-between text-left"
      >
        <h3 className="text-sm font-semibold text-blue-400">📊 Speed Zone Layout (±850m)</h3>
        <span className="text-gray-400 text-lg">{showSpeedZoneLayout ? '−' : '+'}</span>
      </button>
      {showSpeedZoneLayout && (
        <div className="px-4 pb-4">
          <SpeedZoneLayout
            workZoneStart={workZoneStart}
            workZoneEnd={workZoneEnd}
            signageCorridor={signageCorridor}
            speedZones={speedZones}
            intersections={intersections}
            corridorMargin={corridorMargin}
            sourceNote={sourceNote}
          />
        </div>
      )}
    </div>
  );
}

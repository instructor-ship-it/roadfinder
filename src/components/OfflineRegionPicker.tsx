'use client';

import { useEffect } from 'react';
import { downloadSize, type DataManifest } from '@/lib/download-roads';

interface OfflineRegionPickerProps {
  manifest: DataManifest | null;
  onLoadManifest: () => void;
  /** null = not chosen yet (all regions) */
  selected: string[] | null;
  onChange: (keys: string[]) => void;
  disabled?: boolean;
}

const mb = (bytes: number) => `${Math.max(1, Math.round(bytes / 1048576))} MB`;

/** Tick the regions to keep on the phone for offline use, with their download sizes */
export function OfflineRegionPicker({
  manifest,
  onLoadManifest,
  selected,
  onChange,
  disabled = false,
}: OfflineRegionPickerProps) {
  useEffect(() => {
    if (!manifest) onLoadManifest();
  }, [manifest, onLoadManifest]);

  if (!manifest) {
    return <p className="text-xs text-gray-500">Loading the list of regions…</p>;
  }

  const all = manifest.regions.map((r) => r.key);
  const chosen = selected ?? all;
  const toggle = (key: string) =>
    onChange(chosen.includes(key) ? chosen.filter((k) => k !== key) : [...chosen, key]);
  const total = downloadSize(manifest, chosen);
  const hasSizes = manifest.regions.some((r) => r.bytes > 0);

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <p className="text-xs text-gray-300">Regions to keep on this phone</p>
        <button
          type="button"
          className="text-xs text-cyan-400 disabled:text-gray-600"
          disabled={disabled}
          onClick={() => onChange(chosen.length === all.length ? [] : all)}
        >
          {chosen.length === all.length ? 'Clear all' : 'Tick all'}
        </button>
      </div>
      <div className="grid grid-cols-1 gap-1">
        {manifest.regions.map((r) => (
          <label key={r.key} className="flex items-center gap-2 text-xs text-gray-300">
            <input
              type="checkbox"
              className="h-4 w-4 accent-green-600"
              checked={chosen.includes(r.key)}
              disabled={disabled}
              onChange={() => toggle(r.key)}
            />
            <span className="flex-1">{r.label}</span>
            {r.bytes > 0 && <span className="text-gray-500">{mb(r.bytes)}</span>}
          </label>
        ))}
      </div>
      {hasSizes && chosen.length > 0 && (
        <p className="text-xs text-gray-500">
          Download: about {mb(total)}, including speed zones, signs and pavement data for all of WA.
          Wi-Fi recommended.
        </p>
      )}
      {chosen.length === 0 && (
        <p className="text-xs text-amber-400">Tick at least one region to download.</p>
      )}
    </div>
  );
}

export default OfflineRegionPicker;

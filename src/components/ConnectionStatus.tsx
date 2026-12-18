'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { getDetailedStats, getOfflineMetadata } from '@/lib/offline-db';
import { compareDataVersions, dataVersionText, fetchAppDataDate } from '@/lib/data-version';
import type { ServiceResult, ServiceState } from '@/lib/connection-status';

type Row = { label: string; state: ServiceState | 'unknown'; detail: string };

const DOT: Record<Row['state'], string> = {
  ok: 'bg-green-500',
  slow: 'bg-amber-400',
  down: 'bg-red-500',
  unknown: 'bg-gray-500',
};

interface NetworkInformation {
  type?: string;
  effectiveType?: string;
}

/** What the phone says about its own connection (Android Chrome reports type; not every phone does) */
function phoneRow(): Row {
  if (typeof navigator === 'undefined') return { label: 'Phone', state: 'unknown', detail: '' };
  if (!navigator.onLine)
    return { label: 'Phone', state: 'down', detail: 'offline (no Wi-Fi or mobile data)' };
  const conn = (navigator as Navigator & { connection?: NetworkInformation }).connection;
  const type =
    conn?.type === 'wifi'
      ? 'Wi-Fi'
      : conn?.type === 'cellular'
        ? 'mobile data'
        : conn?.type && conn.type !== 'unknown'
          ? conn.type
          : null;
  const speed = conn?.effectiveType ? ` (${conn.effectiveType.toUpperCase()} speed)` : '';
  const slow = conn?.effectiveType === '2g' || conn?.effectiveType === 'slow-2g';
  return {
    label: 'Phone',
    state: slow ? 'slow' : 'ok',
    detail: `online${type ? ` – ${type}` : ''}${speed}`,
  };
}

function ageText(iso: string | null): string {
  if (!iso) return '';
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  const date = new Date(iso).toLocaleDateString('en-AU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  return days <= 0 ? `saved today` : `saved ${date} (${days} day${days === 1 ? '' : 's'} ago)`;
}

async function dataVersionRow(): Promise<Row> {
  const [phone, appDate] = await Promise.all([getOfflineMetadata(), fetchAppDataDate()]);
  const v = compareDataVersions(appDate, phone?.data_date ?? null, phone?.download_date ?? null);
  return {
    label: 'Main Roads data',
    state: v.status === 'current' ? 'ok' : 'slow',
    detail: dataVersionText(v),
  };
}

async function savedRows(): Promise<Row[]> {
  try {
    const stats = await getDetailedStats();
    return [
      await dataVersionRow(),
      {
        label: 'Saved on phone – roads',
        state: stats.roads.count > 0 ? 'ok' : 'slow',
        detail:
          stats.roads.count > 0
            ? `${stats.roads.count} region${stats.roads.count === 1 ? '' : 's'}, ${ageText(stats.roads.lastSync)}`
            : 'none – download offline data in Settings for use without signal',
      },
      {
        label: 'Saved on phone – speed zones',
        state: stats.speedZones.count > 0 ? 'ok' : 'slow',
        detail:
          stats.speedZones.count > 0
            ? `${stats.speedZones.count} road${stats.speedZones.count === 1 ? '' : 's'}${stats.speedZones.lastSync ? `, ${ageText(stats.speedZones.lastSync)}` : ''}`
            : 'none yet – fetched road by road when you look one up',
      },
    ];
  } catch {
    return [
      { label: 'Saved on phone', state: 'unknown', detail: "couldn't read the phone's storage" },
    ];
  }
}

export function ConnectionStatus() {
  const [rows, setRows] = useState<Row[]>([]);
  const [checking, setChecking] = useState(false);
  const [checkedAt, setCheckedAt] = useState<string | null>(null);

  const check = useCallback(async () => {
    setChecking(true);
    const phone = phoneRow();
    const started = Date.now();
    let serverRow: Row;
    let services: Row[] = [];
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch('/api/status', { cache: 'no-store', signal: controller.signal });
      const data = await res.json();
      if (!res.ok || !Array.isArray(data.services))
        throw new Error(data?.error || `HTTP ${res.status}`);
      serverRow = {
        label: 'Internet & app server',
        state: 'ok',
        detail: `reached (${Date.now() - started} ms)`,
      };
      services = (data.services as ServiceResult[]).map((s) => ({
        label: s.label,
        state: s.state,
        detail: s.detail,
      }));
    } catch {
      serverRow = {
        label: 'Internet & app server',
        state: 'down',
        detail:
          phone.state === 'down'
            ? 'no connection'
            : "can't reach the app's server – the internet may be down here",
      };
      services = [
        {
          label: 'Outside services',
          state: 'unknown',
          detail: 'not checked (no connection to the app)',
        },
      ];
    } finally {
      clearTimeout(timer);
    }
    setRows([phone, serverRow, ...services, ...(await savedRows())]);
    setCheckedAt(new Date().toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' }));
    setChecking(false);
  }, []);

  useEffect(() => {
    // Check when About is opened
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void check();
  }, [check]);

  return (
    <div className="mt-3 rounded-md border border-gray-800 p-2">
      <div className="flex items-center justify-between mb-1">
        <p className="text-xs font-medium text-white">Connection status</p>
        <Button
          size="sm"
          className="h-7 text-xs bg-gray-700 hover:bg-gray-600"
          onClick={() => void check()}
          disabled={checking}
        >
          {checking ? 'Checking…' : 'Check now'}
        </Button>
      </div>
      {rows.length === 0 && checking && <p className="text-xs text-gray-400">Checking…</p>}
      <ul className="space-y-1">
        {rows.map((r) => (
          <li key={r.label} className="flex items-start gap-2 text-xs">
            <span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${DOT[r.state]}`} aria-hidden />
            <span className="text-gray-300">
              {r.label}
              <span className="text-gray-500"> – {r.detail}</span>
            </span>
          </li>
        ))}
      </ul>
      {checkedAt && (
        <p className="mt-1 text-[11px] text-gray-500">
          Checked {checkedAt}. Green working · amber slow or nothing saved · red down (the note says
          what the app uses instead).
        </p>
      )}
    </div>
  );
}

export default ConnectionStatus;

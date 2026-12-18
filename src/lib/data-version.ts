/**
 * Which Main Roads data the app holds (public/data/metadata.json `download_date`: when the
 * "Refresh Main Roads data" job fetched it) against what this phone downloaded.
 */

export type DataVersionStatus =
  | 'current' // phone has the app's copy
  | 'newer' // the app has newer data than the phone
  | 'unknown' // phone data saved before data dates were recorded
  | 'none' // nothing saved on the phone
  | 'app-unknown'; // couldn't read the app's copy date (no signal)

export interface DataVersion {
  status: DataVersionStatus;
  /** Date of the app's copy of the Main Roads data */
  appDate: string | null;
  /** Date of the Main Roads data on this phone */
  phoneDate: string | null;
  /** When this phone downloaded it */
  phoneDownloaded: string | null;
}

export function formatDataDate(iso: string | null | undefined): string {
  if (!iso) return 'unknown';
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? 'unknown'
    : d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function compareDataVersions(
  appDate: string | null,
  phoneDate: string | null,
  phoneDownloaded: string | null
): DataVersion {
  const base = { appDate, phoneDate, phoneDownloaded };
  if (!phoneDownloaded) return { status: 'none', ...base };
  if (!phoneDate) return { status: 'unknown', ...base };
  if (!appDate) return { status: 'app-unknown', ...base };
  const newer = new Date(appDate).getTime() > new Date(phoneDate).getTime() + 60_000;
  return { status: newer ? 'newer' : 'current', ...base };
}

/** One line for the screen, the Connection status and the debug info */
export function dataVersionText(v: DataVersion): string {
  const app = formatDataDate(v.appDate);
  const phone = formatDataDate(v.phoneDate);
  switch (v.status) {
    case 'none':
      return `Nothing saved on this phone yet. App's copy: Main Roads data from ${app}.`;
    case 'unknown':
      return `On this phone: downloaded ${formatDataDate(v.phoneDownloaded)}, data date unknown – tap Update Data to check. App's copy: Main Roads data from ${app}.`;
    case 'app-unknown':
      return `On this phone: Main Roads data from ${phone}. Couldn't check the app's copy (no signal?).`;
    case 'newer':
      return `Newer data available: the app has Main Roads data from ${app}; this phone has ${phone}. Tap Update Data.`;
    case 'current':
      return `Up to date: Main Roads data from ${app} on this phone.`;
  }
}

/** Date of the app's copy (public/data/metadata.json), or null if it can't be read */
export async function fetchAppDataDate(timeoutMs = 8000): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch('/data/metadata.json', {
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const json = await res.json();
    return typeof json.download_date === 'string' ? json.download_date : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

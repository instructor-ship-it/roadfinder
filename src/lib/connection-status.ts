/**
 * Connection status checks for Settings → About.
 *
 * The app's server runs these (it is what talks to Main Roads and the other
 * services), so the result matches what the app is actually getting.
 */

import {
  MRWA_LAYERS,
  ALL_ROADS_URL,
  ROAD_NETWORK_COPY_URL,
  INTERSECTIONS_COPY_URL,
} from './mrwa-arcgis';
import { BOM_WA_WARNINGS_URL, isRssFeed } from './bom-feed';

export type ServiceState = 'ok' | 'slow' | 'down';

export interface ServiceCheck {
  id: string;
  label: string;
  /** What the app uses for this when the service is down */
  fallback?: string;
  url: string;
  /** Decide from the response whether the service is working */
  works: (status: number, body: string) => boolean;
  /** ArcGIS layer description (?f=json): read when the data was last changed, if given */
  layerInfoUrl?: string;
}

export interface ServiceResult {
  id: string;
  label: string;
  state: ServiceState;
  ms: number | null;
  detail: string;
  /** When Main Roads last changed this layer's data, if their server says */
  lastEdited?: string | null;
}

/** Slower than this counts as slow (amber) */
export const SLOW_MS = 3000;
/** Give up after this */
export const CHECK_TIMEOUT_MS = 8000;

const arcgisQuery = (layerUrl: string, where = '1=1') =>
  `${layerUrl}?where=${encodeURIComponent(where)}&outFields=*&returnGeometry=false&resultRecordCount=1&f=json`;

/** ArcGIS answers HTTP 200 with {"error": …} when a layer is broken */
const arcgisWorks = (status: number, body: string) => {
  if (status !== 200) return false;
  try {
    const json = JSON.parse(body);
    return !json.error && Array.isArray(json.features);
  } catch {
    return false;
  }
};

export const SERVICE_CHECKS: ServiceCheck[] = [
  {
    id: 'mrwa-roads',
    label: 'Main Roads – roads & SLKs',
    fallback: "using Main Roads' online copy",
    url: arcgisQuery(ALL_ROADS_URL, "ROAD = 'H005'"),
    layerInfoUrl: `${MRWA_LAYERS}/17?f=json`,
    works: arcgisWorks,
  },
  {
    id: 'mrwa-intersections',
    label: 'Main Roads – intersections',
    fallback: "using Main Roads' online intersections layer",
    url: arcgisQuery(`${MRWA_LAYERS}/6/query`),
    layerInfoUrl: `${MRWA_LAYERS}/6?f=json`,
    works: arcgisWorks,
  },
  {
    id: 'mrwa-speed',
    label: 'Main Roads – speed zones',
    fallback: "using the app's copy of the speed zones",
    url: arcgisQuery(`${MRWA_LAYERS}/8/query`),
    layerInfoUrl: `${MRWA_LAYERS}/8?f=json`,
    works: arcgisWorks,
  },
  {
    id: 'agol-roads',
    label: "Main Roads' online copy – roads",
    url: arcgisQuery(ROAD_NETWORK_COPY_URL),
    works: arcgisWorks,
  },
  {
    id: 'agol-intersections',
    label: "Main Roads' online copy – intersections",
    url: arcgisQuery(INTERSECTIONS_COPY_URL),
    works: arcgisWorks,
  },
  {
    id: 'weather',
    label: 'Weather (Open-Meteo)',
    url: 'https://api.open-meteo.com/v1/forecast?latitude=-31.95&longitude=115.86&current=temperature_2m',
    works: (status, body) => status === 200 && body.includes('temperature_2m'),
  },
  {
    id: 'bom',
    label: 'BOM weather warnings',
    url: BOM_WA_WARNINGS_URL,
    works: (status, body) => status === 200 && isRssFeed(body),
  },
  {
    // No key is sent: any answer (normally 401) means the service is up. Costs nothing.
    id: 'claude',
    label: 'Claude (AI Q&A)',
    url: 'https://api.anthropic.com/v1/models',
    works: (status) => status > 0 && status < 500,
  },
];

export function describeResult(
  check: Pick<ServiceCheck, 'fallback'>,
  works: boolean,
  ms: number | null,
  error?: string,
  httpStatus?: number
): { state: ServiceState; detail: string } {
  if (!works) {
    const why =
      error === 'timeout'
        ? `no answer in ${CHECK_TIMEOUT_MS / 1000} s`
        : httpStatus && httpStatus !== 200
          ? `not working (error ${httpStatus})`
          : httpStatus === 200
            ? 'not working (unexpected reply)'
            : 'not working';
    return { state: 'down', detail: check.fallback ? `${why} – ${check.fallback}` : why };
  }
  if (ms !== null && ms > SLOW_MS) {
    return { state: 'slow', detail: `slow (${(ms / 1000).toFixed(1)} s)` };
  }
  return { state: 'ok', detail: ms !== null ? `${ms} ms` : 'working' };
}

/**
 * When an ArcGIS layer's data was last changed: editingInfo.dataLastEditDate or
 * lastEditDate (milliseconds) in the layer description, if the server gives one.
 */
export function layerLastEdited(body: string): string | null {
  try {
    const info = JSON.parse(body)?.editingInfo;
    const ms = info?.dataLastEditDate ?? info?.lastEditDate;
    return typeof ms === 'number' && ms > 0 ? new Date(ms).toISOString() : null;
  } catch {
    return null;
  }
}

async function fetchLastEdited(url: string, fetchFn: typeof fetch): Promise<string | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);
  try {
    const res = await fetchFn(url, { signal: controller.signal, cache: 'no-store' });
    return res.status === 200 ? layerLastEdited(await res.text()) : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function runCheck(
  check: ServiceCheck,
  fetchFn: typeof fetch = fetch
): Promise<ServiceResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);
  const started = Date.now();
  try {
    const res = await fetchFn(check.url, {
      signal: controller.signal,
      cache: 'no-store',
      headers: { 'User-Agent': 'roadfinder-status-check' },
    });
    const body = await res.text();
    const ms = Date.now() - started;
    const works = check.works(res.status, body);
    const result = describeResult(check, works, ms, undefined, res.status);
    let lastEdited: string | null = null;
    if (works && check.layerInfoUrl) {
      lastEdited = await fetchLastEdited(check.layerInfoUrl, fetchFn);
      if (lastEdited) {
        const when = new Date(lastEdited).toLocaleDateString('en-AU', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          timeZone: 'Australia/Perth',
        });
        result.detail += ` · data last changed ${when}`;
      }
    }
    return { id: check.id, label: check.label, ms, ...result, lastEdited };
  } catch (err) {
    const timedOut = controller.signal.aborted || (err as Error)?.name === 'AbortError';
    return {
      id: check.id,
      label: check.label,
      ms: null,
      ...describeResult(check, false, null, timedOut ? 'timeout' : 'error'),
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function runAllChecks(fetchFn: typeof fetch = fetch): Promise<ServiceResult[]> {
  return Promise.all(SERVICE_CHECKS.map((c) => runCheck(c, fetchFn)));
}

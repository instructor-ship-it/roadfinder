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
}

export interface ServiceResult {
  id: string;
  label: string;
  state: ServiceState;
  ms: number | null;
  detail: string;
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
    works: arcgisWorks,
  },
  {
    id: 'mrwa-intersections',
    label: 'Main Roads – intersections',
    fallback: "using Main Roads' online intersections layer",
    url: arcgisQuery(`${MRWA_LAYERS}/6/query`),
    works: arcgisWorks,
  },
  {
    id: 'mrwa-speed',
    label: 'Main Roads – speed zones',
    fallback: "using the app's copy of the speed zones",
    url: arcgisQuery(`${MRWA_LAYERS}/8/query`),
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
    return {
      id: check.id,
      label: check.label,
      ms,
      ...describeResult(check, check.works(res.status, body), ms, undefined, res.status),
    };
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

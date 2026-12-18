/**
 * Offline data download: fetches the app's copy of the Main Roads data from /public/data/
 * and hands it to the caller to save on the phone.
 *
 * - Only the chosen regions are downloaded (all of WA is about 230 MB).
 * - Progress reports which file and how many MB have arrived.
 * - Speed zones and signs are grouped by road once, so matching them to a region's roads
 *   is quick (it used to compare every zone with every road – billions of checks for Metro).
 * - Nothing is cleared first: each region is saved over the phone's old copy as it arrives,
 *   and a file that fails stops the download with an error. Old data the new download
 *   doesn't replace is removed only after it succeeds (pruneOfflineData).
 */

const DATA_BASE = '/data';

export interface DownloadProgress {
  stage: string;
  current: number;
  total: number;
  message: string;
  region?: string;
}

export interface RegionInfo {
  /** File key: roads-<key>.json */
  key: string;
  /** Region name stored with the roads (what the region picker uses) */
  region: string;
  /** Name to show */
  label: string;
  bytes: number;
  roads: number;
}

export interface DataManifest {
  built?: string;
  files: Record<string, number>;
  regions: RegionInfo[];
}

/** Used if manifest.json can't be read (older deploys) */
const FALLBACK_REGIONS: RegionInfo[] = [
  ['great-southern', 'Great Southern'],
  ['kimberley', 'Kimberley'],
  ['metropolitan', 'Metropolitan'],
  ['mid-west-gascoyne', 'Mid West-Gascoyne'],
  ['pilbara', 'Pilbara'],
  ['south-west', 'South West'],
  ['wheatbelt', 'Wheatbelt'],
  ['unknown', 'Unknown'],
].map(([key, region]) => ({
  key,
  region,
  label: key === 'unknown' ? 'Goldfields-Esperance & other' : region,
  bytes: 0,
  roads: 0,
}));

/** Files every download needs, with what to call them in the progress line */
const SHARED_FILES = {
  speedZones: ['speed-zones.json', 'speed zones'],
  railCrossings: ['rail-crossings.json', 'rail crossings'],
  regulatorySigns: ['regulatory-signs.json', 'regulatory signs'],
  warningSigns: ['warning-signs.json', 'warning signs'],
  pavement: ['pavement-data.json', 'pavement data (lanes, widths)'],
  traffic: ['traffic-data.json', 'traffic counts'],
  amenities: ['amenities.json', 'amenities (hospitals, fuel, toilets)'],
} as const;

/** Optional files: a failure leaves that data out instead of stopping the download */
const OPTIONAL: ReadonlyArray<keyof typeof SHARED_FILES> = ['pavement', 'traffic', 'amenities'];

const mb = (bytes: number) => (bytes / 1048576).toFixed(bytes < 10 * 1048576 ? 1 : 0);

/**
 * Check if static data is available
 */
export async function checkStaticData(): Promise<{ available: boolean; metadata?: any }> {
  try {
    const response = await fetch(`${DATA_BASE}/metadata.json`);
    if (!response.ok) {
      return { available: false };
    }
    const metadata = await response.json();
    return { available: true, metadata };
  } catch {
    return { available: false };
  }
}

/** The regions and file sizes (public/data/manifest.json) */
export async function getDataManifest(): Promise<DataManifest> {
  try {
    const response = await fetch(`${DATA_BASE}/manifest.json`, { cache: 'no-cache' });
    if (response.ok) {
      const manifest = (await response.json()) as DataManifest;
      if (Array.isArray(manifest.regions) && manifest.regions.length) return manifest;
    }
  } catch {
    // fall through
  }
  return { files: {}, regions: FALLBACK_REGIONS };
}

/** Megabytes the chosen regions need, shared files included */
export function downloadSize(manifest: DataManifest, regionKeys: string[]): number {
  const shared = Object.values(SHARED_FILES).reduce((t, [f]) => t + (manifest.files[f] || 0), 0);
  const regions = manifest.regions
    .filter((r) => regionKeys.includes(r.key))
    .reduce((t, r) => t + r.bytes, 0);
  return shared + regions;
}

/**
 * Fetch a JSON file, reporting MB received as it arrives.
 * Throws if the file doesn't arrive or isn't valid JSON.
 */
export async function fetchJsonWithProgress(
  url: string,
  expectedBytes: number,
  onBytes: (received: number, expected: number) => void
): Promise<any> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url.split('/').pop()}: HTTP ${response.status}`);
  if (!response.body) return response.json();

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  let lastReport = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    if (received - lastReport > 512 * 1024) {
      lastReport = received;
      onBytes(received, expectedBytes);
    }
  }
  onBytes(received, expectedBytes);
  const bytes = new Uint8Array(received);
  let offset = 0;
  for (const c of chunks) {
    bytes.set(c, offset);
    offset += c.length;
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}

/** Group records by road_id once, so each region's share is a quick lookup */
export function groupByRoad<T extends { road_id?: string }>(records: T[]): Map<string, T[]> {
  const byRoad = new Map<string, T[]>();
  for (const r of records) {
    if (!r.road_id) continue;
    let list = byRoad.get(r.road_id);
    if (!list) byRoad.set(r.road_id, (list = []));
    list.push(r);
  }
  return byRoad;
}

/** The records for a set of roads, from a grouped list */
export function recordsForRoads<T>(byRoad: Map<string, T[]>, roadIds: Iterable<string>): T[] {
  const out: T[] = [];
  for (const id of new Set(roadIds)) {
    const list = byRoad.get(id);
    if (list) out.push(...list);
  }
  return out;
}

export interface LoadResult {
  totalRoads: number;
  totalSpeedZones: number;
  totalRailCrossings: number;
  totalRegulatorySigns: number;
  totalWarningSigns: number;
  totalPavement: number;
  totalTraffic: number;
  totalAmenities: number;
  regions: string[];
  roadIds: Set<string>;
}

/**
 * Download the chosen regions and give them to the store callbacks.
 * The shared files come first; then each region is downloaded and stored in turn (one
 * region in memory at a time). The caller removes old data only after this succeeds.
 */
export async function loadStaticData(
  storeData: (
    region: string,
    roads: any[],
    speedZones: any[],
    railCrossings?: any[],
    regulatorySigns?: any[],
    warningSigns?: any[]
  ) => Promise<void>,
  onProgress?: (progress: DownloadProgress) => void,
  storePavement?: (data: any[]) => Promise<void>,
  storeTraffic?: (data: any[]) => Promise<void>,
  storeAmenities?: (data: {
    hospitals: any[];
    fuelStations: any[];
    toilets: any[];
  }) => Promise<void>,
  regionKeys?: string[]
): Promise<LoadResult> {
  const manifest = await getDataManifest();
  const regions = regionKeys
    ? manifest.regions.filter((r) => regionKeys.includes(r.key))
    : manifest.regions;
  if (regions.length === 0) throw new Error('No regions chosen');

  const sharedKeys = Object.keys(SHARED_FILES) as (keyof typeof SHARED_FILES)[];
  const totalSteps = sharedKeys.length + regions.length + 1;
  const totalBytes = downloadSize(
    manifest,
    regions.map((r) => r.key)
  );
  let doneBytes = 0;
  let step = 0;

  const report = (message: string, region?: string) =>
    onProgress?.({ stage: 'loading', current: step, total: totalSteps, message, region });

  const fetchStep = async (file: string, label: string) => {
    step++;
    const expected = manifest.files[file] || 0;
    const json = await fetchJsonWithProgress(`${DATA_BASE}/${file}`, expected, (got) => {
      const total = totalBytes
        ? ` – ${mb(doneBytes + Math.min(got, expected || got))} of ${mb(totalBytes)} MB in all`
        : ` – ${mb(got)} MB`;
      report(`Step ${step} of ${totalSteps}: ${label}${total}`, label);
    });
    doneBytes += expected;
    return json;
  };

  // 1. Shared files (everything is downloaded before anything is stored)
  const shared: Partial<Record<keyof typeof SHARED_FILES, any>> = {};
  for (const key of sharedKeys) {
    const [file, label] = SHARED_FILES[key];
    try {
      shared[key] = await fetchStep(file, label);
    } catch (e) {
      if (!OPTIONAL.includes(key)) {
        throw new Error(`Couldn't download ${label}: ${(e as Error).message}`);
      }
      shared[key] = null;
    }
  }

  // 2. Regions: download each and save it over the phone's old copy of that region.
  //    Nothing is cleared first, so a failure part-way leaves the phone's data usable.
  const speedByRoad = groupByRoad<any>(shared.speedZones?.speedZones || []);
  const railByRoad = groupByRoad<any>(shared.railCrossings?.railCrossings || []);
  const regByRoad = groupByRoad<any>(shared.regulatorySigns?.regulatorySigns || []);
  const warnByRoad = groupByRoad<any>(shared.warningSigns?.warningSigns || []);

  const result: LoadResult = {
    totalRoads: 0,
    totalSpeedZones: 0,
    totalRailCrossings: 0,
    totalRegulatorySigns: 0,
    totalWarningSigns: 0,
    totalPavement: 0,
    totalTraffic: 0,
    totalAmenities: 0,
    regions: [],
    roadIds: new Set(),
  };

  for (const info of regions) {
    let data;
    try {
      data = await fetchStep(`roads-${info.key}.json`, `${info.label} roads`);
    } catch (e) {
      throw new Error(`Couldn't download ${info.label}: ${(e as Error).message}`);
    }
    const roads = data.roads || [];
    report(`Step ${step} of ${totalSteps}: saving ${info.label} on this phone…`, info.label);
    const ids = roads.map((r: any) => r.road_id as string);
    const zones = recordsForRoads(speedByRoad, ids);
    const rail = recordsForRoads(railByRoad, ids);
    const reg = recordsForRoads(regByRoad, ids);
    const warn = recordsForRoads(warnByRoad, ids);
    await storeData(info.region, roads, zones, rail, reg, warn);
    ids.forEach((id: string) => result.roadIds.add(id));
    result.totalRoads += roads.length;
    result.totalSpeedZones += zones.length;
    result.totalRailCrossings += rail.length;
    result.totalRegulatorySigns += reg.length;
    result.totalWarningSigns += warn.length;
    result.regions.push(info.region);
  }

  // 3. Data for all roads
  step = totalSteps;
  report(`Step ${step} of ${totalSteps}: saving pavement, traffic and amenities…`);
  const pavement = shared.pavement?.pavement || [];
  if (storePavement && pavement.length) {
    await storePavement(pavement);
    result.totalPavement = pavement.length;
  }
  const traffic = shared.traffic?.traffic || [];
  if (storeTraffic && traffic.length) {
    await storeTraffic(traffic);
    result.totalTraffic = traffic.length;
  }
  const a = shared.amenities;
  if (storeAmenities && a) {
    result.totalAmenities =
      (a.hospitals?.length || 0) + (a.fuelStations?.length || 0) + (a.toilets?.length || 0);
    if (result.totalAmenities > 0) {
      await storeAmenities({
        hospitals: a.hospitals || [],
        fuelStations: a.fuelStations || [],
        toilets: a.toilets || [],
      });
    }
  }

  return result;
}

/**
 * Get list of available regions
 */
export function getAvailableRegions(): string[] {
  return FALLBACK_REGIONS.map((r) => r.region);
}

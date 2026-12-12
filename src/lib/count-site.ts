import type { TrafficData } from '@/types/shared';

/** Counts further away than this, or older than this, get a warning */
export const COUNT_SITE_FAR_KM = 5;
export const COUNT_SITE_OLD_YEARS = 3;

/** End year of a traffic year: "2024/25" → 2025, "2023" → 2023 */
export function countYearEnd(year: string | null | undefined): number | null {
  const m = String(year || '').match(/(\d{4})(?:\/(\d{2}))?/);
  if (!m) return null;
  return m[2] ? Number(m[1]) + 1 : Number(m[1]);
}

/**
 * Where the count was taken, for the screen and the report, plus warnings when it is far
 * from the work zone, old, or its distance isn't known.
 * e.g. "East of Berry Brow Rd – 2.4 km west of work zone (2024/25)"
 */
export function describeCountSite(
  traffic: Pick<TrafficData, 'count_site' | 'distance_to_site' | 'aadt_year'> | null | undefined,
  now: Date = new Date()
): { text: string; warnings: string[] } | null {
  if (!traffic) return null;
  const site = traffic.count_site;
  const km = site?.distance_km ?? traffic.distance_to_site ?? null;
  const year = site?.year || traffic.aadt_year;
  const parts: string[] = [];
  if (site?.location) parts.push(site.location);
  if (km !== null && km !== undefined) {
    parts.push(`${km} km${site?.direction ? ` ${site.direction}` : ''} of work zone`);
  } else {
    parts.push(`distance unknown${site?.matched_by ? ` (matched by ${site.matched_by})` : ''}`);
  }
  const text = `${parts.join(' – ')}${year ? ` (${year})` : ''}`;

  const warnings: string[] = [];
  if (km === null || km === undefined) {
    warnings.push(
      'Count site location unknown – check it suits this work zone or do an on-site count'
    );
  } else if (km > COUNT_SITE_FAR_KM) {
    warnings.push(
      `Count site is ${km} km from the work zone – volumes may differ; consider an on-site count`
    );
  }
  const end = countYearEnd(year);
  if (end !== null && now.getFullYear() - end >= COUNT_SITE_OLD_YEARS) {
    warnings.push(`Count is from ${year} – consider an on-site count`);
  }
  return { text, warnings };
}

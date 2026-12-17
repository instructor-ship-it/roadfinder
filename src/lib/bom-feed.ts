/**
 * BOM's WA warnings RSS feed (IDZ00060) – the one feed the app uses for weather
 * warnings (home-screen banner, Warnings section, work zone report and the status check).
 * Not these: IDZ00067 refuses the app's server, and /wa/warnings/rss.xml has
 * returned a web page since BOM's new website (October 2025).
 */
export const BOM_WA_WARNINGS_URL = 'http://www.bom.gov.au/fwo/IDZ00060.warnings_wa.xml';

/** Shown instead of "no warnings" when BOM couldn't be checked */
export const BOM_UNCHECKED_TEXT =
  "Couldn't check BOM weather warnings – check bom.gov.au or the BOM Weather app before going out.";

/**
 * True only for a real RSS feed. BOM can answer with a web page (an error or
 * a moved-page notice) which would otherwise read as "no warnings".
 */
export function isRssFeed(text: string): boolean {
  return /<rss[\s>]/i.test(text) && /<channel[\s>]/i.test(text);
}

/**
 * Marine-only warnings (wind and sea on the water) don't apply to road work and
 * are hidden; the app shows how many were hidden. Land wind comes as its own
 * warning (e.g. Severe Weather Warning), and tsunami warnings are always kept.
 */
export function isMarineWarning(title: string): boolean {
  const t = title.toLowerCase();
  if (t.includes('tsunami')) return false;
  return /marine|coastal waters|ocean wind|hazardous surf/.test(t);
}

export function marineHiddenText(count: number): string {
  return `${count} marine warning${count === 1 ? '' : 's'} not shown (wind and sea on the water only).`;
}

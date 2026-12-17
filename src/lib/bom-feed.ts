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

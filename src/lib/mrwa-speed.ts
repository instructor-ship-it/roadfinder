/**
 * Main Roads' speed zone layer gives SPEED_LIMIT as text such as "110km/h".
 * Default zones read "50km/h applies in built up areas or 110km/h outside
 * built up areas": those are flagged as defaults (speed 110) so the phone can
 * work out which applies from the zones next to them (correctDefaultZones),
 * the same as the full offline download does.
 */
export function parseMrwaSpeed(text: unknown): { speed: number; isDefault: boolean } | null {
  if (typeof text === 'number')
    return Number.isFinite(text) ? { speed: text, isDefault: false } : null;
  if (typeof text !== 'string') return null;
  const numbers = text.match(/\d+/g);
  if (!numbers) return null;
  if (numbers.length > 1) return { speed: 110, isDefault: true };
  return { speed: parseInt(numbers[0], 10), isDefault: false };
}

/** Where a road's speed zones came from, for the note under the Speed Zone Layout. */
export type SpeedZoneOrigin =
  | 'phone'
  | 'mrwa'
  | 'app-copy'
  | 'none'
  | 'unreachable' // no answer at all (no signal)
  | 'refused' // the server turned the request down
  | 'server-error'; // the server answered with an error

export function speedZoneSourceNote(
  origin: SpeedZoneOrigin | null,
  dataDate: string | null
): string | null {
  const month = dataDate
    ? new Date(dataDate).toLocaleDateString('en-AU', { month: 'long', year: 'numeric' })
    : null;
  switch (origin) {
    case 'phone':
      return 'Speed zones: saved on this phone (Main Roads data).';
    case 'mrwa':
      return 'Speed zones: fetched from Main Roads and saved on this phone.';
    case 'app-copy':
      return `Speed zones: from the app's copy of the Main Roads data${month ? ` (${month})` : ''}, saved on this phone. Main Roads may have changed a zone since – check the signs on site.`;
    case 'none':
      return `No speed zones for this road in Main Roads' data${month ? ` (${month} copy)` : ''}. Check the posted speed on site.`;
    case 'refused':
      return "The app couldn't look up this road's speed zones (the request was turned down). Check the posted speed on site.";
    case 'server-error':
      return "The app's server had a problem fetching this road's speed zones – try again shortly. Check the posted speed on site.";
    case 'unreachable':
      return 'No speed zones saved on this phone for this road, and the app could not reach its server to fetch them (no signal?). Try again with signal, or download offline data in Settings.';
    default:
      return null;
  }
}

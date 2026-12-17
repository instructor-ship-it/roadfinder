import { describe, it, expect, vi } from 'vitest';
import { isRssFeed, BOM_WA_WARNINGS_URL } from '../bom-feed';
import { SERVICE_CHECKS, runCheck } from '../connection-status';

const FEED =
  '<?xml version="1.0"?><rss version="2.0"><channel><title>WA warnings</title></channel></rss>';
const PAGE = '<!DOCTYPE html><html><body>This page has moved</body></html>';
const reply = (status: number, body: string) =>
  vi.fn(async () => ({ status, text: async () => body }) as unknown as Response);
const bom = SERVICE_CHECKS.find((c) => c.id === 'bom')!;

describe('BOM warnings feed', () => {
  it('accepts a real RSS feed, even with no warnings in it', () => {
    expect(isRssFeed(FEED)).toBe(true);
  });
  it('rejects a web page, so it never reads as "no warnings"', () => {
    expect(isRssFeed(PAGE)).toBe(false);
    expect(isRssFeed('')).toBe(false);
  });
  it('the status check tests the feed the app uses', async () => {
    expect(bom.url).toBe(BOM_WA_WARNINGS_URL);
    expect((await runCheck(bom, reply(200, FEED))).state).toBe('ok');
  });
  it('shows the error code when BOM refuses', async () => {
    const r = await runCheck(bom, reply(403, 'Forbidden'));
    expect(r.state).toBe('down');
    expect(r.detail).toContain('error 403');
  });
  it('a web page instead of the feed is down', async () => {
    const r = await runCheck(bom, reply(200, PAGE));
    expect(r.state).toBe('down');
    expect(r.detail).toContain('unexpected reply');
  });
});

import { isMarineWarning, marineHiddenText } from '../bom-feed';

describe('marine warnings', () => {
  it('hides marine-only warnings', () => {
    expect(isMarineWarning('17/07:55 WST Marine Wind Warning Summary for Western Australia')).toBe(
      true
    );
    expect(isMarineWarning('Gale Warning for Perth Local Waters and Coastal Waters')).toBe(true);
    expect(isMarineWarning('Hazardous Surf Warning for Lower West coast')).toBe(true);
    expect(isMarineWarning('Ocean Wind Warning')).toBe(true);
  });
  it('keeps land warnings and tsunami warnings', () => {
    expect(isMarineWarning('16/13:55 WST Heatwave Warning (WA)')).toBe(false);
    expect(isMarineWarning('Severe Weather Warning for damaging winds')).toBe(false);
    expect(isMarineWarning('Tsunami Warning - Marine and Immediate Foreshore Threat')).toBe(false);
  });
  it('says how many were hidden', () => {
    expect(marineHiddenText(1)).toBe(
      '1 marine warning not shown (wind and sea on the water only).'
    );
    expect(marineHiddenText(2)).toContain('2 marine warnings');
  });
});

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

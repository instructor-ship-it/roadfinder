import { describe, it, expect, vi } from 'vitest';
import { compareDataVersions, dataVersionText, formatDataDate } from '../data-version';
import { layerLastEdited, runCheck, SERVICE_CHECKS } from '../connection-status';

const MARCH = '2026-03-09T20:56:51.011Z';
const DEC = '2026-12-18T02:00:00.000Z';

describe('Main Roads data date: app copy against the phone', () => {
  it('nothing on the phone', () => {
    const v = compareDataVersions(MARCH, null, null);
    expect(v.status).toBe('none');
    expect(dataVersionText(v)).toContain('Nothing saved on this phone');
  });

  it('phone downloaded before dates were recorded', () => {
    const v = compareDataVersions(MARCH, null, DEC);
    expect(v.status).toBe('unknown');
    expect(dataVersionText(v)).toContain('data date unknown');
  });

  it('phone has the app’s copy', () => {
    const v = compareDataVersions(MARCH, MARCH, DEC);
    expect(v.status).toBe('current');
    expect(dataVersionText(v)).toMatch(/Up to date.*2026/);
  });

  it('app has newer data than the phone', () => {
    const v = compareDataVersions(DEC, MARCH, DEC);
    expect(v.status).toBe('newer');
    expect(dataVersionText(v)).toContain('Tap Update Data');
  });

  it('no signal to check the app’s copy', () => {
    expect(compareDataVersions(null, MARCH, DEC).status).toBe('app-unknown');
  });

  it('formats dates the Australian way', () => {
    expect(formatDataDate(MARCH)).toMatch(/10 Mar 2026|9 Mar 2026/);
    expect(formatDataDate(null)).toBe('unknown');
  });
});

describe('Main Roads layer last changed', () => {
  it('reads the layer description', () => {
    expect(layerLastEdited('{"editingInfo":{"lastEditDate":1765958400000}}')).toBe(
      new Date(1765958400000).toISOString()
    );
    expect(
      layerLastEdited('{"editingInfo":{"dataLastEditDate":1765958400000,"lastEditDate":1}}')
    ).toBe(new Date(1765958400000).toISOString());
    expect(layerLastEdited('{"name":"Speed Zones"}')).toBeNull();
    expect(layerLastEdited('not json')).toBeNull();
  });

  it('adds it to the status line when Main Roads gives it', async () => {
    const check = SERVICE_CHECKS.find((c) => c.id === 'mrwa-speed')!;
    const fetchFn = vi.fn(async (url: string) => ({
      status: 200,
      text: async () =>
        url.includes('/query')
          ? '{"features":[{}]}'
          : '{"editingInfo":{"lastEditDate":1765958400000}}',
    })) as unknown as typeof fetch;
    const r = await runCheck(check, fetchFn);
    expect(r.state).toBe('ok');
    expect(r.detail).toContain('data last changed');
    expect(r.lastEdited).toBe(new Date(1765958400000).toISOString());
  });
});

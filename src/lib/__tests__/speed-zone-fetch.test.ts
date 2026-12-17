// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { parseMrwaSpeed, speedZoneSourceNote } from '../mrwa-speed';

// Minimal in-memory stand-in for the phone's IndexedDB 'speedZones' store
const store = new Map<string, unknown>();
function request<T>(result: T) {
  const req: { result: T; onsuccess?: () => void; onerror?: () => void } = { result };
  setTimeout(() => req.onsuccess?.(), 0);
  return req;
}
const fakeDb = {
  transaction: () => {
    const tx: { oncomplete?: () => void; onerror?: () => void; objectStore: () => unknown } = {
      objectStore: () => ({
        get: (key: string) => request(store.get(key)),
        put: (value: { road_id: string }) => {
          store.set(value.road_id, value);
          return request(undefined);
        },
      }),
    };
    setTimeout(() => tx.oncomplete?.(), 5);
    return tx;
  },
};
vi.mock('../offline-db/db-core', () => ({ initDB: async () => fakeDb }));

const { getSpeedZones, getSpeedZoneSource, clearSpeedZoneCache } =
  await import('../offline-db/speed-zones');

describe('parseMrwaSpeed', () => {
  it('reads Main Roads speed text', () => {
    expect(parseMrwaSpeed('110km/h')).toEqual({ speed: 110, isDefault: false });
    expect(parseMrwaSpeed(80)).toEqual({ speed: 80, isDefault: false });
  });
  it('flags default zones instead of taking the first number', () => {
    expect(
      parseMrwaSpeed('50km/h applies in built up areas or 110km/h outside built up areas')
    ).toEqual({ speed: 110, isDefault: true });
  });
  it('rejects text with no speed', () => {
    expect(parseMrwaSpeed('Unknown')).toBeNull();
    expect(parseMrwaSpeed(null)).toBeNull();
  });
});

describe('speedZoneSourceNote', () => {
  it('names the app copy and its date', () => {
    const note = speedZoneSourceNote('app-copy', '2026-03-09T20:56:51.011Z');
    expect(note).toContain("app's copy");
    expect(note).toContain('2026');
    expect(note).toContain('check the signs on site');
  });
  it('says when there is no signal', () => {
    expect(speedZoneSourceNote('unreachable', null)).toContain('could not reach');
  });
  it('gives nothing when unknown', () => {
    expect(speedZoneSourceNote(null, null)).toBeNull();
  });
});

describe('getSpeedZones fetches a road the phone has no zones for', () => {
  beforeEach(() => {
    store.clear();
    clearSpeedZoneCache();
    localStorage.clear();
  });

  it('fetches once, saves on the phone and reports the source', async () => {
    const fetchMock = vi.fn(async (_url: string) => ({
      ok: true,
      json: async () => ({
        source: 'app-copy',
        data_date: '2026-03-09T20:56:51.011Z',
        zones: [
          {
            road_id: 'H999',
            road_name: 'Test Hwy',
            start_slk: 0,
            end_slk: 250,
            speed_limit: 110,
            carriageway: 'Single',
          },
        ],
      }),
    }));
    vi.stubGlobal('fetch', fetchMock);

    const zones = await getSpeedZones('H999');
    expect(zones).toHaveLength(1);
    expect(zones[0].speed_limit).toBe(110);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain('action=speedzones&road_id=H999');
    expect(store.has('H999')).toBe(true); // saved for offline use
    expect(getSpeedZoneSource('H999')?.origin).toBe('app-copy');

    // Saved now: no second fetch
    clearSpeedZoneCache();
    await getSpeedZones('H999');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  it('does not ask again for a road the server has no zones for', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      json: async () => ({ source: 'app-copy', data_date: null, zones: [] }),
    }));
    vi.stubGlobal('fetch', fetchMock);
    expect(await getSpeedZones('M888')).toEqual([]);
    clearSpeedZoneCache();
    expect(await getSpeedZones('M888')).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(getSpeedZoneSource('M888')?.origin).toBe('none');
    vi.unstubAllGlobals();
  });

  it('marks the road unreachable when there is no signal', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('offline');
      })
    );
    expect(await getSpeedZones('H777')).toEqual([]);
    expect(getSpeedZoneSource('H777')?.origin).toBe('unreachable');
    vi.unstubAllGlobals();
  });
});

describe('when the server turns the request down', () => {
  beforeEach(() => {
    store.clear();
    clearSpeedZoneCache();
  });

  it('says the request was turned down, not "no signal", and does not ask again', async () => {
    const fetchMock = vi.fn(async () => ({ ok: false, status: 400, json: async () => ({}) }));
    vi.stubGlobal('fetch', fetchMock);
    expect(await getSpeedZones('X400')).toEqual([]);
    expect(getSpeedZoneSource('X400')?.origin).toBe('refused');
    expect(speedZoneSourceNote('refused', null)).toContain('turned down');
    clearSpeedZoneCache();
    await getSpeedZones('X400');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  it('a server error is reported as such', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 503, json: async () => ({}) }))
    );
    await getSpeedZones('X503');
    expect(getSpeedZoneSource('X503')?.origin).toBe('server-error');
    vi.unstubAllGlobals();
  });
});

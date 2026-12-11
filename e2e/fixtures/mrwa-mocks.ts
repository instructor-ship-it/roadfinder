import type { Page } from '@playwright/test';

/**
 * Fake answers for the app's Main Roads WA–backed API routes.
 *
 * The real routes call gisservices.mainroads.wa.gov.au, which is not reliably
 * reachable from CI runners (and is a live third-party service), so tests that
 * pick a road or run a work zone lookup mock these routes instead.
 *
 * Call `mockMrwaApis(page)` before `page.goto()`. The mocks are set on the
 * browser context, and playwright.config.ts turns on
 * PW_EXPERIMENTAL_SERVICE_WORKER_NETWORK_EVENTS, so requests made through the
 * app's service worker are caught too (the service worker stays active, so
 * offline tests still work).
 */

export const MOCK_REGIONS = [
  'Metropolitan',
  'Wheatbelt',
  'South West',
  'Great Southern',
  'Goldfields-Esperance',
  'Mid West-Gascoyne',
  'Pilbara',
  'Kimberley',
];

export const MOCK_ROADS = [
  {
    road_id: 'H005',
    road_name: 'Great Eastern Hwy',
    min_slk: 0,
    max_slk: 590.5,
    region: 'Wheatbelt',
  },
  {
    road_id: 'H052',
    road_name: 'Brookton Hwy',
    min_slk: 0,
    max_slk: 147.2,
    region: 'Wheatbelt',
  },
  {
    road_id: 'M031',
    road_name: 'Northam-Cranbrook Rd',
    min_slk: 0,
    max_slk: 310.8,
    region: 'Wheatbelt',
  },
];

function position(lat: number, lon: number) {
  return { lat, lon, speed: '110', cwy: 'Single' };
}

/** A plausible work zone result on Great Eastern Hwy near Northam */
export function mockWorkZoneResult(roadId: string, startSlk: number, endSlk: number) {
  const road = MOCK_ROADS.find((r) => r.road_id === roadId) ?? MOCK_ROADS[0];
  const lat = -31.65;
  const lon = 116.67;
  return {
    road_id: road.road_id,
    road_name: road.road_name,
    network_type: 'State Road',
    region: road.region,
    work_zone: {
      start_slk: startSlk,
      end_slk: endSlk,
      length_m: Math.round(Math.abs(endSlk - startSlk) * 1000),
      start: position(lat, lon),
      end: position(lat - 0.003, lon + 0.004),
    },
    tc_positions: {
      start_slk: startSlk - 0.1,
      end_slk: endSlk + 0.1,
      start: position(lat + 0.001, lon - 0.001),
      end: position(lat - 0.004, lon + 0.005),
      tc_length_m: 100,
    },
    approach_signs: {
      start_slk: startSlk - 0.5,
      end_slk: endSlk + 0.5,
      start: position(lat + 0.004, lon - 0.004),
      end: position(lat - 0.007, lon + 0.008),
    },
    speed_zones: {
      approach_start: '110',
      tc_start: '110',
      work_zone_start: '110',
      work_zone_end: '110',
      tc_end: '110',
      approach_end: '110',
    },
    carriageway: 'Single',
    pavement: {
      lanes: 2,
      width_m: 7.4,
      cwy: 'Single',
      total_pave_width: 10.4,
      total_seal_width: 9.4,
      sealed_shoulder_l: 1.0,
      sealed_shoulder_r: 1.0,
      unsealed_shoulder_l: 1.5,
      unsealed_shoulder_r: 1.5,
      kerb_l: null,
      kerb_r: null,
    },
    midpoint: { lat: lat - 0.0015, lon: lon + 0.002, slk: (startSlk + endSlk) / 2 },
    google_maps: {
      work_zone_start: `https://www.google.com/maps?q=${lat},${lon}`,
      work_zone_end: `https://www.google.com/maps?q=${lat - 0.003},${lon + 0.004}`,
      tc_start: null,
      tc_end: null,
    },
  };
}

export async function mockMrwaApis(page: Page) {
  await page.context().route('**/api/roads**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());

    if (request.method() === 'POST') {
      let body: { road_id?: string; start_slk?: number; end_slk?: number } = {};
      try {
        body = request.postDataJSON() ?? {};
      } catch {
        body = {};
      }
      const start = Number(body.start_slk ?? 100);
      const end = Number(body.end_slk ?? start);
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(mockWorkZoneResult(body.road_id ?? 'H005', start, end)),
      });
      return;
    }

    const action = url.searchParams.get('action');
    if (action === 'regions') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ regions: MOCK_REGIONS }),
      });
      return;
    }
    if (action === 'list') {
      const region = url.searchParams.get('region');
      const roads = region ? MOCK_ROADS.filter((r) => r.region === region) : MOCK_ROADS;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ roads }),
      });
      return;
    }
    if (action === 'detail') {
      const roadId = url.searchParams.get('road_id');
      const road = MOCK_ROADS.find((r) => r.road_id === roadId) ?? MOCK_ROADS[0];
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(road),
      });
      return;
    }

    await route.continue();
  });
}

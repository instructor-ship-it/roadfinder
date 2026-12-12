import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  buildPrestartReport,
  prestartText,
  prestartHtml,
  signSpacingText,
  signSpacingApproaches,
  intersectionsText,
  savePrestartSettings,
  rememberAiSuggestion,
  aiKey,
} from '../report-sections';

const index = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'public/library/mrwa/tmp/tgs-index.json'), 'utf8')
);
const frames = JSON.parse(
  fs.readFileSync(
    path.join(process.cwd(), 'public/library/tgs-data/MMS_Frame_Layouts.json'),
    'utf8'
  )
).frameLayouts;

const pos = { lat: -31.32, lon: 116.83 };
const result: any = {
  road_id: 'M032',
  road_name: 'Northam Pithara Rd',
  carriageway: 'Single',
  work_zone: { start_slk: 41.73, end_slk: 41.73, length_m: 0, start: pos, end: pos },
  tc_positions: { start_slk: 41.63, end_slk: 41.83, start: pos, end: pos },
  speed_zones: { approach_start: '110km/h', work_zone_start: '110km/h', approach_end: '110km/h' },
  pavement: { lanes: 2 },
};
const traffic: any = {
  aadt: 909,
  peak_hour_volume: 91,
  heavy_vehicle_percent: 22.8,
  aadt_year: '2020/21',
};

describe('report sections match the screen', () => {
  beforeEach(() => {
    localStorage.clear();
    rememberAiSuggestion('', null);
  });

  it('prints the choices made on the Pre-start card', () => {
    savePrestartSettings({ crewPosition: '1.2-3.0', laneSituation: 'normal', tcSpacingM: 120 });
    localStorage.setItem('heavy_vehicle_type_M032', 'road-train');
    const r = buildPrestartReport({
      result,
      traffic,
      userTrafficOverride: null,
      crossRoads: [],
      corridorIntersections: [],
      index,
      frames,
    });
    const text = prestartText(r).join('\n');
    expect(text).toMatch(/Crew works: 1.2 – 3.0 m from traffic/);
    expect(text).toMatch(/Heavy vehicles mostly: Road trains/);
    expect(text).toMatch(/Distance between TCs: 120 m/);
    expect(text).toMatch(/Worksite speed: +60 km\/h/);
    expect(text).toMatch(/RF-047/);
    expect(text).toMatch(/Load-out for RF-047/);
    expect(text).toMatch(/AI TGS suggestion:\n  Not run for these choices/);
    expect(prestartHtml(r)).toMatch(/RF-047/);
  });

  it('includes the AI suggestion made for the same choices', () => {
    savePrestartSettings({ crewPosition: 'within-1.2', laneSituation: 'normal', tcSpacingM: 100 });
    const first = buildPrestartReport({
      result,
      traffic,
      userTrafficOverride: null,
      crossRoads: [],
      corridorIntersections: [],
      index,
      frames,
    });
    rememberAiSuggestion(aiKey('M032', 41.73, first.input), {
      summary: 'RF-046 fits.',
      suggestions: [
        {
          id: 'RF-046',
          title: 't',
          page: 335,
          implementation: 'TMI with BWTM',
          role: 'best',
          reason: 'r',
        },
      ],
      cautions: [],
      dropped: [],
      model: 'claude-haiku-5-5',
      costUsd: 0.01,
    });
    const again = buildPrestartReport({
      result,
      traffic,
      userTrafficOverride: null,
      crossRoads: [],
      corridorIntersections: [],
      index,
      frames,
    });
    expect(prestartText(again).join('\n')).toMatch(/1\. RF-046 \[best\]/);
    // Different choices: the suggestion no longer applies
    savePrestartSettings({ crewPosition: '1.2-3.0', laneSituation: 'normal', tcSpacingM: 100 });
    const changed = buildPrestartReport({
      result,
      traffic,
      userTrafficOverride: null,
      crossRoads: [],
      corridorIntersections: [],
      index,
      frames,
    });
    expect(changed.ai).toBeNull();
  });

  it('prints the same sign spacing rows as the screen', () => {
    const rows = signSpacingApproaches('110km/h', '110km/h')[0].rows;
    const text = signSpacingText('110km/h', '110km/h').join('\n');
    for (const r of rows) expect(text).toContain(`${r.label}: ${r.value}`);
  });

  it('says when no intersections were found', () => {
    expect(intersectionsText(result, [], []).join('\n')).toMatch(
      /Between the TCs[^\n]*\n  None found/
    );
  });
});

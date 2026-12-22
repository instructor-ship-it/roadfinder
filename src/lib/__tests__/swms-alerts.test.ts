import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  toIncidents,
  incidentsForActivity,
  incidentsForActivities,
  HAZARD_TYPE_LABELS,
  type SwmsAlertDoc,
} from '../swms-alerts';

const read = (p: string) => JSON.parse(fs.readFileSync(path.join(process.cwd(), p), 'utf8'));
const alertDocs: SwmsAlertDoc[] = read('public/library/alerts-data/index.json').documents;
const swms = read('public/data/swms-data.json');

type DocOver = Omit<Partial<SwmsAlertDoc>, 'alert'> & { alert: Partial<SwmsAlertDoc['alert']> };
const doc = (over: DocOver): SwmsAlertDoc => ({
  filename: 'f.pdf',
  folder: 'red',
  ...over,
  alert: {
    banner_colour: 'Red',
    short_description: 'Something happened',
    date_of_incident: '2026-01-01',
    ...over.alert,
  },
});

describe('toIncidents', () => {
  it('folds a Red preliminary into its Grey final', () => {
    const red = doc({
      filename: 'red.pdf',
      folder: 'red',
      linked_grey_banner: 'grey.pdf',
      alert: { eqsafe_number: 57872, is_lti: true, key_details: ['slipped on batter'] },
    });
    const grey = doc({
      filename: 'grey.pdf',
      folder: 'grey',
      linked_red_banner: 'red.pdf',
      alert: {
        incident_number: 'INC-0003',
        banner_colour: 'Grey',
        corrective_actions: ['Use three points of contact'],
        tc_relevance: { classification: 'direct', subcategory: 'tc_injured' },
      },
    });
    const inc = toIncidents([red, grey]);
    expect(inc).toHaveLength(1);
    expect(inc[0]).toMatchObject({
      ref: 'INC-0003',
      final: true,
      isLti: true,
      hazardType: 'tc_injured',
      correctiveActions: ['Use three points of contact'],
    });
    expect(inc[0].text).toContain('slipped on batter');
  });

  it('leaves out advice notices and sorts newest first', () => {
    const inc = toIncidents([
      doc({ filename: 'a', alert: { eqsafe_number: 1, date_of_incident: '2023-05-01' } }),
      doc({ filename: 'n', folder: 'notice', alert: { short_description: 'Advice' } }),
      doc({ filename: 'b', alert: { eqsafe_number: 2, date_of_incident: '2025-05-01' } }),
    ]);
    expect(inc.map((i) => i.ref)).toEqual(['EQ#2', 'EQ#1']);
  });

  it('gives one entry per incident in the real library', () => {
    const inc = toIncidents(alertDocs);
    expect(inc.length).toBeGreaterThanOrEqual(184); // 184 in Dec 2026
    expect(new Set(inc.map((i) => i.ref)).size).toBe(inc.length);
  });
});

describe('matching activities to alerts', () => {
  const incidents = toIncidents(alertDocs);
  const activity = (id: string) => swms.work_activities.find((a: { id: string }) => a.id === id);

  it('matches by hazard type, not words in the title', () => {
    const inc = incidentsForActivity({ alertHazardTypes: ['utility_strike'] }, incidents);
    expect(inc.length).toBeGreaterThan(0);
    expect(inc.every((i) => i.hazardType === 'utility_strike')).toBe(true);
  });

  it('applies alertMentions to narrow a hazard type', () => {
    const inc = incidentsForActivity(activity('excavation'), incidents);
    const refs = inc.map((i) => i.ref);
    expect(refs).toContain('EQ#28900'); // service strike during drainage excavation
    expect(refs).not.toContain('INC-0368'); // loader rollover in a materials pit
  });

  it('an empty hazard type list finds nothing (no fallback to words)', () => {
    expect(
      incidentsForActivity({ alertHazardTypes: [], keywords: ['crossing'] }, incidents)
    ).toEqual([]);
  });

  it('falls back to title words when an activity has no hazard type list', () => {
    const inc = incidentsForActivity({ alertActivityMatches: ['arc'] }, incidents);
    expect(inc.some((i) => i.title.toLowerCase().includes('arc'))).toBe(true);
  });

  it('lists each incident once across several activities', () => {
    const inc = incidentsForActivities(
      [activity('lane-closure'), activity('traffic-control')],
      incidents
    );
    expect(new Set(inc.map((i) => i.ref)).size).toBe(inc.length);
  });

  it('every work activity lists hazard types that exist, and finds alerts if it lists any', () => {
    for (const a of swms.work_activities) {
      expect(Array.isArray(a.alertHazardTypes), a.id).toBe(true);
      for (const t of a.alertHazardTypes)
        expect(HAZARD_TYPE_LABELS[t], `${a.id}: ${t}`).toBeTruthy();
      // An empty list means no alert in the library fits yet (e.g. pedestrians and cyclists)
      if (a.alertHazardTypes.length > 0)
        expect(incidentsForActivity(a, incidents).length, a.id).toBeGreaterThan(0);
    }
  });

  it('travel to and from site pulls driving, vehicle and fatigue alerts', () => {
    const inc = incidentsForActivity(activity('travel'), incidents);
    expect(inc.length).toBeGreaterThanOrEqual(31); // 31 in Dec 2026
    expect(inc.map((i) => i.ref)).toContain('EQ#29072'); // micro-sleep at 110 km/h
  });
});

describe('swms-data risk registers', () => {
  it('cites the current TMP revision', () => {
    for (const r of swms.tmp_risk_register) expect(r.source).toContain('Rev.7');
  });

  it('every otherRiskRefs id exists in other_risk_register', () => {
    const ids = new Set(swms.other_risk_register.map((r: { id: string }) => r.id));
    for (const a of swms.work_activities)
      for (const ref of a.otherRiskRefs ?? []) expect(ids.has(ref), `${a.id}: ${ref}`).toBe(true);
  });

  it('holds the whole TMP Rev 7 generic risk register (97 items), each id once', () => {
    const ids = swms.tmp_risk_register.map((r: { id: string }) => r.id);
    expect(ids.length).toBe(97);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('every tmpRiskRefs entry matches at least one register item', () => {
    const ids: string[] = swms.tmp_risk_register.map((r: { id: string }) => r.id);
    for (const a of swms.work_activities)
      for (const ref of a.tmpRiskRefs)
        expect(
          ids.some((id) => id === ref || id.startsWith(`${ref}.`)),
          `${a.id}: ${ref}`
        ).toBe(true);
  });

  it('every risk rating is in the risk matrix', () => {
    const levels = swms.risk_matrix.rating_levels;
    for (const r of swms.tmp_risk_register) {
      expect(levels[r.preTreatmentRisk.rating], `${r.id} pre`).toBeTruthy();
      expect(levels[r.residualRisk.rating], `${r.id} residual`).toBeTruthy();
    }
  });

  it('numbers consequences as the TMP matrix does (5 = Catastrophic)', () => {
    expect(swms.risk_matrix.consequence_labels['5']).toBe('Catastrophic');
    expect(swms.risk_matrix.consequence_labels['1']).toBe('Insignificant');
  });
});

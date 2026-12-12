import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  buildPrestartPlan,
  candidateDrawings,
  loadOut,
  postedSpeedFits,
  type PrestartInput,
} from '../prestart';

const index = JSON.parse(
  fs.readFileSync(path.join(process.cwd(), 'public/library/mrwa/tmp/tgs-index.json'), 'utf8')
);
const layouts = JSON.parse(
  fs.readFileSync(
    path.join(process.cwd(), 'public/library/tgs-data/MMS_Frame_Layouts.json'),
    'utf8'
  )
).frameLayouts;

const base: PrestartInput = {
  postedSpeed: 110,
  lanes: 2,
  crewPosition: 'within-1.2',
  laneSituation: 'normal',
  tcSpacingM: 100,
  workAreaM: 50,
  vphBothDir: 678, // Northam, H005 SLK 100 (6,783 AADT)
  heavyPct: 26.3,
  intersectionsInSite: [],
  intersectionsInCorridor: [],
  countWarnings: [],
};
const ids = (p: { drawings: { id: string }[] }) => p.drawings.map((d) => d.id);

describe('pre-start plan', () => {
  it('reads TMP speed ranges', () => {
    expect(postedSpeedFits('50-110km/h', 110)).toBe(true);
    expect(postedSpeedFits('70-110km/h', 60)).toBe(false);
    expect(postedSpeedFits('≤60km/h', 60)).toBe(true);
    expect(postedSpeedFits('≤60km/h', 80)).toBe(false);
  });

  it('near the centre line on a 110 road: 40 km/h, single lane road reversible flow drawings incl. RF-046', () => {
    const plan = buildPrestartPlan(base, index);
    expect(plan.worksiteSpeed).toBe('40 km/h');
    expect(ids(plan)).toEqual(expect.arrayContaining(['RF-002', 'RF-006', 'RF-046']));
    expect(ids(plan)).not.toContain('RF-047');
    expect(plan.drawings.every((d) => /within 1\.2m/.test(d.title))).toBe(true);
  });

  it('near the fog line: 60 km/h and the 1.2–3.0 m drawings', () => {
    const plan = buildPrestartPlan({ ...base, crewPosition: '1.2-3.0' }, index);
    expect(plan.worksiteSpeed).toBe('60 km/h');
    expect(ids(plan)).toEqual(expect.arrayContaining(['RF-003', 'RF-007', 'RF-047']));
  });

  it('overtaking lane: only overtaking lane drawings', () => {
    const { drawings } = candidateDrawings(index, { ...base, laneSituation: 'in-overtaking' });
    expect(drawings.length).toBeGreaterThan(0);
    expect(drawings.every((d) => /overtaking lane/i.test(d.title))).toBe(true);
  });

  it('off road on a 110 road: works off road drawings', () => {
    const plan = buildPrestartPlan({ ...base, crewPosition: 'over-3.0' }, index);
    expect(plan.worksiteSpeed).toBe('80 km/h');
    expect(ids(plan)).toContain('WR-003');
  });

  it('checks the TC spacing against the traffic (CoP Table 15) and flags end of queue at 80+', () => {
    const ok = buildPrestartPlan(base, index);
    expect(ok.checks[0]).toMatchObject({ ok: true });
    expect(ok.checks[0].text).toMatch(/maximum 100m/);
    const busy = buildPrestartPlan({ ...base, vphBothDir: 1663 }, index);
    expect(busy.checks[0]).toMatchObject({ ok: false });
    expect(busy.checks[0].text).toMatch(/maximum 70m/);
    expect(ok.prepareFor.join(' ')).toMatch(/end of queue protection must be implemented/);
  });

  it('lists intersections between the TCs and in the corridor', () => {
    const plan = buildPrestartPlan(
      {
        ...base,
        intersectionsInSite: [{ name: 'Malabaine Rd', slk: 100.05, roadType: 'Local Road' }],
        intersectionsInCorridor: [
          { name: 'Malabaine Rd', slk: 100.05 },
          { name: 'Yilgarn Ave', slk: 100.48 },
        ],
      },
      index
    );
    const text = plan.prepareFor.join('\n');
    expect(text).toMatch(/between the TCs: Malabaine Rd/);
    expect(text).toMatch(/signage corridor: Yilgarn Ave/);
    expect(ids(plan).some((id) => ['RF-026', 'RF-035'].includes(id))).toBe(true);
  });

  it('flags dual carriageway changes and casualty crashes near the site', () => {
    const plan = buildPrestartPlan(
      {
        ...base,
        intersectionsInCorridor: [
          { name: 'GREAT EASTERN HWY - START DUAL', slk: 100.56 },
          { name: 'Yilgarn Av Slip Rd', slk: 100.9, crashes: 'Casualty Crashes' },
          { name: 'Yilgarn Av', slk: 100.839, crashes: 'Property Damage Crashes Only' },
        ],
      },
      index
    );
    const text = plan.prepareFor.join('\n');
    expect(text).toMatch(/becomes dual carriageway at SLK 100.56/);
    expect(text).toMatch(/Casualty Crashes recorded at Yilgarn Av Slip Rd/);
    expect(text).not.toMatch(/Property Damage Crashes Only recorded/);
    expect(text).not.toMatch(/signage corridor: GREAT EASTERN HWY - START DUAL/);
  });

  it('builds the RF-046 load-out for both approaches', () => {
    const list = loadOut(layouts['RF-046'].approachFrames, 110, 'RF-046', '110');
    const get = (k: string) => list.find((l) => l.item === k)?.count;
    expect(get('80 speed sign')).toBe(2);
    expect(get('40 speed sign')).toBe(2);
    expect(get('ROAD WORK AHEAD')).toBe(4);
    expect(get('STOP HERE WHEN DIRECTED')).toBe(2);
    expect(get('PTCD (portable traffic control device)')).toBe(2);
    // 90 km/h road: no 80 frame
    const slower = loadOut(layouts['RF-046'].approachFrames, 90, 'RF-046', '90');
    expect(slower.find((l) => l.item === '80 speed sign')).toBeUndefined();
  });
});

describe('long vehicle routes', () => {
  it('knows the Great Northern Hwy triples trial until 31 Dec 2026', async () => {
    const { longVehicleRoute } = await import('../heavy-vehicles');
    expect(longVehicleRoute('H006', 100, new Date('2026-12-12'))?.type).toBe('triple');
    expect(longVehicleRoute('H006', 100, new Date('2027-01-01'))).toBeNull();
    expect(longVehicleRoute('H005', 100, new Date('2026-12-12'))).toBeNull();
  });

  it('warns about triples in the pre-start plan', () => {
    const plan = buildPrestartPlan(
      { ...base, heavyType: 'triple', longVehicleNote: '🚛 trial' },
      index
    );
    expect(plan.prepareFor.join(' ')).toMatch(/53.5 m combinations: each takes about 56.5 m/);
    expect(plan.checks.find((c) => /Maximum hold/.test(c.text))?.text).toMatch(
      /triple road trains/
    );
  });
});

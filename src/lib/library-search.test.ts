import { describe, it, expect } from 'vitest';
import { searchLibrary, ALERTS_GROUP } from './library-search';

// Uses the real page text in data/library-text/ (built by scripts/build-library-text.py)
describe('library search – MRWA safety alerts', () => {
  const question = 'Have traffic controllers been hit by vehicles in the work zone?';

  it('searches only the alerts when the alerts group is chosen', () => {
    const pages = searchLibrary(question, [], [ALERTS_GROUP]);
    expect(pages.length).toBeGreaterThan(5);
    for (const p of pages) {
      expect(p.group).toBe(ALERTS_GROUP);
      expect(p.docId.startsWith('alert-')).toBe(true);
    }
  });

  it('includes at most 5 alerts when searching everything', () => {
    const pages = searchLibrary(
      'have there been any incidents with traffic controllers being hit by vehicles'
    );
    const alerts = pages.filter((p) => p.group === ALERTS_GROUP);
    expect(alerts.length).toBeGreaterThan(0);
    expect(alerts.length).toBeLessThanOrEqual(5);
    expect(pages.length).toBeGreaterThan(alerts.length);
  });

  it('finds alerts for a short incident question when searching everything', () => {
    // John's first real question returned no alerts before 1.43.1
    const pages = searchLibrary('Have traffic controllers been hit by vehicles');
    expect(pages.filter((p) => p.group === ALERTS_GROUP).length).toBeGreaterThanOrEqual(3);
  });

  it('adds no alerts to a plain rules question', () => {
    const pages = searchLibrary('minimum taper length on an 80 km/h road');
    expect(pages.some((p) => p.group === ALERTS_GROUP)).toBe(false);
  });

  it('leaves the alerts out when other documents are chosen', () => {
    const all = searchLibrary('taper length lane closure');
    const docId = all.find((p) => p.group !== ALERTS_GROUP)!.docId;
    const pages = searchLibrary(question, [], [docId]);
    expect(pages.every((p) => p.docId === docId)).toBe(true);
  });
});

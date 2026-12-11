import { describe, it, expect } from 'vitest';
import { searchLibrary, ALERTS_GROUP } from './library-search';
import cases from './qa-accuracy-cases.json';

// Free part of the Q&A accuracy check: for each question with a known answer, the search must
// put the page holding that answer in front of Claude. (The full check, which asks Claude, is
// scripts/qa-accuracy.mjs.) The real app also adds search terms suggested by Claude Haiku, so
// this is the stricter test.
describe('AI Q&A accuracy – search finds the answer page', () => {
  for (const c of cases.cases) {
    it(c.id, () => {
      const pages = searchLibrary(c.question);
      const src = c.source as {
        docId?: string;
        docIds?: string[];
        page?: number;
        alertsAtLeast?: number;
      };
      if (src.docIds) {
        expect(pages.some((p) => src.docIds!.some((d) => p.docId.startsWith(d)))).toBe(true);
      }
      if (src.alertsAtLeast) {
        expect(pages.filter((p) => p.group === ALERTS_GROUP).length).toBeGreaterThanOrEqual(
          src.alertsAtLeast
        );
      }
      if (src.docId) {
        const found = pages.some(
          (p) => p.docId.startsWith(src.docId!) && (src.page === undefined || p.page === src.page)
        );
        expect(
          found,
          `${src.docId}${src.page ? ` page ${src.page}` : ''} not in: ${pages
            .map((p) => `${p.docId}:${p.page}`)
            .join(', ')}`
        ).toBe(true);
      }
    });
  }
});

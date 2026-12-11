import { describe, expect, it } from 'vitest';
import { singlePageFile } from '../page-files';

describe('singlePageFile', () => {
  const pattern = '/library/mrwa/tmp/pages/page-{nnn}.pdf';
  it('pads the page number to 3 digits', () => {
    expect(singlePageFile(pattern, 7)).toBe('/library/mrwa/tmp/pages/page-007.pdf');
    expect(singlePageFile(pattern, 394)).toBe('/library/mrwa/tmp/pages/page-394.pdf');
  });
  it('counts from the first page of a later part', () => {
    expect(singlePageFile(pattern, 1, 261)).toBe('/library/mrwa/tmp/pages/page-261.pdf');
    expect(singlePageFile(pattern, 134, 261)).toBe('/library/mrwa/tmp/pages/page-394.pdf');
  });
});

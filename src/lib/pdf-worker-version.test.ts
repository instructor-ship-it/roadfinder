import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// The PDF viewer loads its worker from public/pdfjs/. It must be the same pdf.js version as
// the installed pdfjs-dist (used by react-pdf), or every PDF fails to open with
// "The API version does not match the Worker version". After updating react-pdf run:
//   cp node_modules/pdfjs-dist/build/pdf.worker.min.mjs public/pdfjs/
describe('PDF worker', () => {
  it('matches the installed pdf.js version', () => {
    const root = process.cwd();
    const installed = JSON.parse(
      readFileSync(join(root, 'node_modules/pdfjs-dist/package.json'), 'utf8')
    ).version as string;
    const worker = readFileSync(join(root, 'public/pdfjs/pdf.worker.min.mjs'), 'utf8');
    expect(worker.includes(`"${installed}"`)).toBe(true);
  });
});

/**
 * Documents split into one PDF per page (the TMP, which is over 100 MB as one file).
 * The registry entry's `pageFiles` is a pattern such as "/library/mrwa/tmp/pages/page-{nnn}.pdf":
 * {nnn} is the page number with 3 digits, {n} without padding. `firstPage` is where this
 * registry entry starts in that numbering (TMP part 2 starts at page 261).
 */
export function singlePageFile(pattern: string, page: number, firstPage = 1): string {
  const n = firstPage - 1 + page;
  return pattern.replace('{nnn}', String(n).padStart(3, '0')).replace('{n}', String(n));
}

/**
 * Library page search (server only)
 *
 * Loads the page-by-page text built by scripts/build-library-text.py from
 * data/library-text/ and ranks pages against a question with BM25, so the
 * AI Q&A route can send Claude only the pages that matter.
 *
 * @module lib/library-search
 */

import fs from 'fs';
import path from 'path';

/** Group id of the MRWA safety (banner) alerts – one search entry per alert */
export const ALERTS_GROUP = 'mrwa-banner-alerts';

/** Most alerts in one answer when other documents are searched too */
const MAX_ALERTS_MIXED = 5;

/** Questions about things that have happened, rather than what the rules say */
const INCIDENT_WORDS =
  /\b(incidents?|accidents?|hit|struck|strikes?|injur\w*|happened|near[- ]miss\w*|alerts?|crash\w*|collisions?|killed|fatal\w*|been|ever|examples?|lessons?|past)\b/i;

export interface LibraryPage {
  docId: string;
  /** Document group the page belongs to (the alerts are one group) */
  group: string;
  title: string;
  shortTitle: string;
  agency: string;
  status: string;
  type: string;
  page: number;
  text: string;
}

interface IndexedPage extends LibraryPage {
  tf: Map<string, number>;
  length: number;
  flat: string; // stemmed tokens joined by spaces, for phrase matching
}

interface LibraryIndex {
  pages: IndexedPage[];
  df: Map<string, number>;
  avgLength: number;
}

const TEXT_DIR = path.join(process.cwd(), 'data', 'library-text');

// Common words that carry no search value
const STOPWORDS = new Set(
  (
    'a an and are as at be by can do does for from has have how i if in into is it its may must ' +
    'my no not of on or our shall should so than that the their them then there these they this ' +
    'to under use used using was we were what when where which while who why will with would you ' +
    'your about any all also been being between both each more most other over per such some ' +
    'what whats where wheres need needed required requirement requirements'
  ).split(' ')
);

/** Very light stemmer – enough to match plural / -ing / -ed forms */
function stem(word: string): string {
  if (word.length > 5 && word.endsWith('ing')) return word.slice(0, -3);
  if (word.length > 4 && word.endsWith('ed')) return word.slice(0, -2);
  if (word.length > 4 && word.endsWith('ies')) return word.slice(0, -3) + 'y';
  if (word.length > 4 && word.endsWith('es') && !word.endsWith('ses')) return word.slice(0, -2);
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

export function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9.\s/-]/g, ' ')
    .split(/[\s/]+/)
    .map((w) => w.replace(/^[.-]+|[.-]+$/g, ''))
    .filter((w) => w.length > 1 && !STOPWORDS.has(w))
    .map(stem);
}

/**
 * General guidance outranks a regional TMP, and current documents
 * outrank drafts, superseded documents and other states' codes.
 */
function documentWeight(p: { type: string; status: string; agency: string }): number {
  let w = 1;
  if (p.type === 'traffic-management-plan') w *= 0.8; // Main Roads' generic regional TMP (Wheatbelt)
  if (/superseded/i.test(p.status)) w *= 0.6;
  if (/draft/i.test(p.status)) w *= 0.85;
  if (/vicroads/i.test(p.agency)) w *= 0.8; // Victorian code
  if (p.type === 'safety-alert') w *= 0.75; // incident reports, not requirements
  return w;
}

let cached: LibraryIndex | null = null;

function loadIndex(): LibraryIndex {
  if (cached) return cached;

  const pages: IndexedPage[] = [];
  const df = new Map<string, number>();
  let totalLength = 0;

  let files: string[] = [];
  try {
    files = fs.readdirSync(TEXT_DIR).filter((f) => f.endsWith('.json') && f !== 'index.json');
  } catch {
    files = [];
  }

  for (const file of files) {
    try {
      const doc = JSON.parse(fs.readFileSync(path.join(TEXT_DIR, file), 'utf-8'));
      // A page may carry its own id and titles (the alerts file holds one entry per alert)
      for (const p of doc.pages as {
        page: number;
        text: string;
        docId?: string;
        title?: string;
        shortTitle?: string;
        status?: string;
      }[]) {
        const tokens = tokenize(p.text);
        const tf = new Map<string, number>();
        for (const t of tokens) tf.set(t, (tf.get(t) || 0) + 1);
        for (const t of tf.keys()) df.set(t, (df.get(t) || 0) + 1);
        totalLength += tokens.length;
        pages.push({
          docId: p.docId || doc.id,
          group: doc.id,
          title: p.title || doc.title,
          shortTitle: p.shortTitle || doc.shortTitle,
          agency: doc.agency || '',
          status: p.status || doc.status || '',
          type: doc.type || '',
          page: p.page,
          text: p.text,
          tf,
          length: tokens.length,
          flat: ` ${tokens.join(' ')} `,
        });
      }
    } catch {
      // skip unreadable file
    }
  }

  cached = { pages, df, avgLength: pages.length ? totalLength / pages.length : 1 };
  return cached;
}

export function libraryAvailable(): boolean {
  return loadIndex().pages.length > 0;
}

/**
 * Rank library pages for a question.
 *
 * @param question   The user's question
 * @param extraTerms Extra search words (e.g. technical terms suggested by Claude)
 * @param docIds     Limit to these documents or groups (empty = all)
 * @param maxPages   Most pages to return
 * @param maxWords   Word budget across returned pages
 */
export function searchLibrary(
  question: string,
  extraTerms: string[] = [],
  docIds: string[] = [],
  maxPages = 16,
  maxWords = 11000
): LibraryPage[] {
  const index = loadIndex();
  if (!index.pages.length) return [];

  // Query term weights: the question's own words count fully, extra terms a bit less
  const weights = new Map<string, number>();
  for (const t of tokenize(question)) weights.set(t, Math.max(weights.get(t) || 0, 1));
  for (const term of extraTerms) {
    for (const t of tokenize(term)) weights.set(t, Math.max(weights.get(t) || 0, 0.7));
  }
  if (!weights.size) return [];

  // Two-word phrases from the question get a bonus when they appear together
  const qTokens = tokenize(question);
  const phrases: string[] = [];
  for (let i = 0; i < qTokens.length - 1; i++) phrases.push(`${qTokens[i]} ${qTokens[i + 1]}`);

  const N = index.pages.length;
  const k1 = 1.4;
  const b = 0.75;
  const allowed = docIds.length ? new Set(docIds) : null;

  const scored: { page: IndexedPage; score: number }[] = [];
  for (const page of index.pages) {
    if (allowed && !allowed.has(page.docId) && !allowed.has(page.group)) continue;
    let score = 0;
    for (const [term, w] of weights) {
      const f = page.tf.get(term);
      if (!f) continue;
      const n = index.df.get(term) || 0;
      const idf = Math.log(1 + (N - n + 0.5) / (n + 0.5));
      score +=
        w * idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * page.length) / index.avgLength)));
    }
    if (score <= 0) continue;
    if (phrases.length) {
      for (const ph of phrases) if (page.flat.includes(` ${ph} `)) score *= 1.15;
    }
    score *= documentWeight(page);
    scored.push({ page, score });
  }

  scored.sort((a, b2) => b2.score - a.score);

  // Alerts only fill part of the answer unless they are all that is being searched.
  // When everything is searched, set aside room for the best-matching alerts first,
  // so the standards (which have far more pages) can't crowd them out: more room for
  // questions about incidents, a little for other questions when an alert matches well.
  const alertsOnly = Boolean(allowed) && [...allowed!].every((id) => id === ALERTS_GROUP);
  const reserved: IndexedPage[] = [];
  if (!alertsOnly) {
    const topDoc = scored.find((x) => x.page.group !== ALERTS_GROUP)?.score ?? 0;
    const aboutIncidents = INCIDENT_WORDS.test(question);
    const want = aboutIncidents ? MAX_ALERTS_MIXED : 2;
    const minScore = topDoc * (aboutIncidents ? 0.25 : 0.6);
    for (const { page, score } of scored) {
      if (reserved.length >= want) break;
      if (page.group === ALERTS_GROUP && score >= minScore) reserved.push(page);
    }
  }
  const reservedWords = reserved.reduce((n, p) => n + p.text.split(/\s+/).length, 0);

  const toResult = (page: IndexedPage): LibraryPage => ({
    docId: page.docId,
    group: page.group,
    title: page.title,
    shortTitle: page.shortTitle,
    agency: page.agency,
    status: page.status,
    type: page.type,
    page: page.page,
    text: page.text,
  });

  const out: LibraryPage[] = [];
  let words = 0;
  const perDoc = new Map<string, number>();
  for (const { page } of scored) {
    if (out.length >= maxPages - reserved.length) break;
    // In a mixed search the alerts come only from the reserved set
    if (page.group === ALERTS_GROUP && !alertsOnly) continue;
    // Spread results across documents: at most 4 pages from one document
    const used = perDoc.get(page.docId) || 0;
    if (used >= 4) continue;
    const w = page.text.split(/\s+/).length;
    if (out.length > 0 && words + w > maxWords - reservedWords) continue;
    words += w;
    perDoc.set(page.docId, used + 1);
    out.push(toResult(page));
  }
  // Alerts go after the standards
  for (const page of reserved) out.push(toResult(page));
  return out;
}

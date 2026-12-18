#!/usr/bin/env node
/**
 * Checks freshly downloaded Main Roads data in public/data/ before it is used.
 * Run by the "Refresh Main Roads data" GitHub job after the downloads; also
 * works locally: node scripts/check-data-refresh.mjs
 *
 * For each file it compares the record count with the committed copy (git HEAD)
 * and fails if the file is missing, empty, too big for GitHub (100 MB limit),
 * or has lost more than MAX_DROP of its records (a sign that Main Roads only
 * answered part of the download). Road points must lie in Western Australia.
 * Prints a summary table (Markdown) for the pull request.
 *
 * Also works out whether Main Roads' data actually changed: each file's records are
 * compared regardless of order or download date. Under GitHub Actions it writes
 * changed=true|false to $GITHUB_OUTPUT, so the job opens a pull request only for real
 * changes. (Amenities come from OpenStreetMap and don't count.)
 */
import { readFileSync, existsSync, statSync, readdirSync, appendFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const DATA = 'public/data';
const MAX_DROP = 0.05; // 5 %
const MAX_BYTES = 95 * 1024 * 1024;
// Includes Christmas Island and the Cocos (Keeling) Islands
const WA = { latMin: -36, latMax: -9, lonMin: 96, lonMax: 130 };

/** Files the refresh writes, and which list in each to count */
const FILES = [
  ...readdirSync(DATA)
    .filter((f) => /^roads-.+\.json$/.test(f))
    .map((f) => [f, 'roads']),
  ['speed-zones.json', 'speedZones'],
  ['rail-crossings.json', 'railCrossings'],
  ['regulatory-signs.json', 'regulatorySigns'],
  ['warning-signs.json', 'warningSigns'],
  ['pavement-data.json', 'pavement'],
  ['traffic-data.json', 'traffic'],
];

function count(json, key) {
  return Array.isArray(json?.[key]) ? json[key].length : null;
}

function committedJson(file) {
  try {
    const text = execFileSync('git', ['show', `HEAD:${DATA}/${file}`], {
      maxBuffer: 200 * 1024 * 1024,
    }).toString();
    return JSON.parse(text);
  } catch {
    return null; // new file
  }
}

/** Sort object keys so the same record always prints the same way */
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((k) => [k, canonical(value[k])])
    );
  }
  return value;
}

/** Fingerprint of a file's records, ignoring their order */
export function fingerprint(json, key) {
  const records = Array.isArray(json?.[key]) ? json[key] : [];
  const lines = records.map((r) => JSON.stringify(canonical(r))).sort();
  const hash = createHash('sha256');
  for (const line of lines) hash.update(line + '\n');
  return hash.digest('hex');
}

function roadPointsInWa(json) {
  let checked = 0;
  for (const road of json.roads || []) {
    for (const seg of road.segments || []) {
      const p = seg.geometry?.[0];
      if (!p) continue;
      const [lat, lon] = p; // saved as [lat, lon]
      if (lat < WA.latMin || lat > WA.latMax || lon < WA.lonMin || lon > WA.lonMax) {
        return `${road.road_id} point ${lat},${lon} is outside WA (wrong coordinate system?)`;
      }
      if (++checked >= 200) return null;
    }
  }
  return null;
}

const problems = [];
const rows = [];
const changedFiles = [];
for (const [file, key] of FILES) {
  const path = join(DATA, file);
  if (!existsSync(path)) {
    problems.push(`${file}: missing`);
    continue;
  }
  const bytes = statSync(path).size;
  let json;
  try {
    json = JSON.parse(readFileSync(path, 'utf8'));
  } catch (e) {
    problems.push(`${file}: not valid JSON (${e.message})`);
    continue;
  }
  const now = count(json, key);
  const old = committedJson(file);
  const before = count(old, key);
  const same = old !== null && fingerprint(old, key) === fingerprint(json, key);
  if (!same) changedFiles.push(file);
  let note = '';
  if (!now) problems.push(`${file}: no records`);
  if (bytes > MAX_BYTES) problems.push(`${file}: ${(bytes / 1048576).toFixed(0)} MB – too big for GitHub`);
  if (before && now !== null && now < before * (1 - MAX_DROP)) {
    problems.push(`${file}: ${now} records, was ${before} (lost more than ${MAX_DROP * 100}%)`);
  }
  if (key === 'roads' && now) {
    const bad = roadPointsInWa(json);
    if (bad) problems.push(`${file}: ${bad}`);
  }
  if (before !== null && now !== null) {
    const diff = now - before;
    note = same ? 'unchanged' : diff === 0 ? 'records changed' : `${diff > 0 ? '+' : ''}${diff}`;
  } else note = 'new';
  rows.push(`| ${file} | ${before ?? '–'} | ${now ?? '–'} | ${note} | ${(bytes / 1048576).toFixed(1)} MB |`);
}

console.log('| File | Before | Now | Change | Size |');
console.log('| --- | ---: | ---: | ---: | ---: |');
console.log(rows.join('\n'));
if (problems.length) {
  console.log('\n**Problems – data not used:**');
  for (const p of problems) console.log(`- ${p}`);
  process.exit(1);
}
console.log('\nAll checks passed.');
console.log(
  changedFiles.length
    ? `\nChanged since the app's copy: ${changedFiles.join(', ')}`
    : "\nMain Roads' data is unchanged since the app's copy."
);
if (process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changedFiles.length > 0}\n`);
}

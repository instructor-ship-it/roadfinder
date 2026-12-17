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
 */
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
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

function committed(file, key) {
  try {
    const text = execFileSync('git', ['show', `HEAD:${DATA}/${file}`], {
      maxBuffer: 200 * 1024 * 1024,
    }).toString();
    return count(JSON.parse(text), key);
  } catch {
    return null; // new file
  }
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
  const before = committed(file, key);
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
    note = diff === 0 ? 'same' : `${diff > 0 ? '+' : ''}${diff}`;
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

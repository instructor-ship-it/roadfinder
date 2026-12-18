#!/usr/bin/env node
/**
 * Writes public/data/manifest.json: the offline data files with their sizes, and the road
 * regions with road counts. The phone's offline download uses it to list the regions to
 * choose from and to show progress. Run after any change to public/data/
 * (the "Refresh Main Roads data" job does).
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const DATA = join(import.meta.dirname, '..', 'public', 'data');

// Roads Main Roads gives no region are mostly in Goldfields-Esperance
const UNKNOWN_LABEL = 'Goldfields-Esperance & other';

const files = {};
for (const f of readdirSync(DATA).filter((f) => f.endsWith('.json') && f !== 'manifest.json')) {
  files[f] = statSync(join(DATA, f)).size;
}

const regions = readdirSync(DATA)
  .filter((f) => /^roads-.+\.json$/.test(f))
  .map((f) => {
    const key = f.slice(6, -5);
    const json = JSON.parse(readFileSync(join(DATA, f), 'utf8'));
    return {
      key,
      // Name stored with the roads (what the app's region picker uses)
      region: json.region,
      label: key === 'unknown' ? UNKNOWN_LABEL : json.region,
      bytes: files[f],
      roads: (json.roads || []).length,
    };
  })
  .sort((a, b) => (a.key === 'unknown') - (b.key === 'unknown') || a.label.localeCompare(b.label));

writeFileSync(
  join(DATA, 'manifest.json'),
  JSON.stringify({ built: new Date().toISOString(), files, regions }, null, 2) + '\n'
);
console.log(`manifest.json: ${regions.length} regions, ${Object.keys(files).length} files`);

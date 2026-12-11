#!/usr/bin/env node
/**
 * Builds data/road-regions.json: road ID → Main Roads region and local government for each SLK
 * range (long highways cross several regions), from the
 * offline road files in public/data/roads-*.json. The server uses it to fill in the region
 * when Main Roads' own map server is down and road lookups use the ArcGIS Online copy of the
 * road network (which has no region field). Re-run after `bun run download:all`.
 *
 *   node scripts/build-road-regions.mjs
 */
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(ROOT, 'public', 'data');
const regions = [];
const lgs = [];
const roads = {};
const indexOf = (list, v) => {
  if (!v) return -1;
  let i = list.indexOf(v);
  if (i < 0) i = list.push(v) - 1;
  return i;
};

for (const file of readdirSync(dataDir)
  .filter((f) => /^roads-.*\.json$/.test(f))
  .sort()) {
  const data = JSON.parse(readFileSync(join(dataDir, file), 'utf8'));
  for (const r of data.roads || []) {
    if (!r.road_id) continue;
    const region =
      r.region && r.region !== 'Unknown'
        ? r.region
        : data.region !== 'Unknown'
          ? data.region
          : null;
    (roads[r.road_id] ||= []).push([
      indexOf(regions, region),
      indexOf(lgs, r.local_government),
      r.min_slk,
      r.max_slk,
    ]);
  }
}

mkdirSync(join(ROOT, 'data'), { recursive: true });
writeFileSync(join(ROOT, 'data', 'road-regions.json'), JSON.stringify({ regions, lgs, roads }));
console.log(
  `${Object.keys(roads).length} roads, ${regions.length} regions, ${lgs.length} local governments`
);

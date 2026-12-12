/**
 * Build data/state-road-names.json – { road id: name } for State roads (H… and M…), from the
 * offline road files public/data/roads-<region>.json.
 *
 * With data/road-regions.json (which regions each road runs through, by SLK) it answers
 * /api/roads?action=list when Main Roads' map server is down: the region filter can't be
 * answered by the ArcGIS Online copy of the road network, which has no region field.
 * Run after `bun run download:all`:  node scripts/build-road-list.mjs
 */
import fs from 'node:fs';
import path from 'node:path';

const root = path.dirname(path.dirname(new URL(import.meta.url).pathname));
const dir = path.join(root, 'public', 'data');
const out = {};
for (const file of fs.readdirSync(dir).filter((f) => /^roads-.+\.json$/.test(f))) {
  const data = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
  for (const r of data.roads || []) {
    if (/^[HM]/.test(r.road_id) && r.road_name) out[r.road_id] ||= r.road_name;
  }
}
const file = path.join(root, 'data', 'state-road-names.json');
fs.writeFileSync(file, JSON.stringify(out));
console.log(
  `${Object.keys(out).length} roads → ${path.relative(root, file)} (${Math.round(fs.statSync(file).size / 1024)} KB)`
);

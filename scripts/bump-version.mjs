#!/usr/bin/env node
/**
 * Bump the app version everywhere it appears, in one step.
 *
 *   bun run bump <patch|minor|major|x.y.z> "Title" "note" ["note" ...] [--dry-run]
 *
 * Examples
 *   bun run bump patch "Corrected alert 56820" "Fixed: alert 56820 shows the corrected time"
 *   bun run bump minor "Mark SLK tool" "Added: Mark SLK under Tools" "Changed: menu order"
 *
 * A note may start with Added:, Changed:, Fixed: or Removed: – that decides its heading in
 * CHANGELOG.md (no prefix = Changed). Every note also becomes a bullet in the "(Current)"
 * history entry in README.md and PROJECT_CONTEXT.md.
 *
 * Updates: package.json, SettingsDrawer APP_VERSION, README badge + history,
 * PROJECT_CONTEXT current version + history, worklog, both RC1_Test_Checklist.md copies,
 * CHANGELOG.md. Then runs the version check. Nothing is written with --dry-run.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SECTIONS = ['Added', 'Changed', 'Fixed', 'Removed'];

function fail(msg) {
  console.error(`✖ ${msg}`);
  console.error('Usage: bun run bump <patch|minor|major|x.y.z> "Title" "note" ["note" ...] [--dry-run]');
  process.exit(1);
}

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const [kind, title, ...notes] = args.filter((a) => a !== '--dry-run');
if (!kind || !title) fail('Give the kind of change and a title.');
if (!notes.length) fail('Give at least one note describing the change.');

const pkgPath = join(ROOT, 'package.json');
const pkg = JSON.parse(readFileSync(pkgPath, 'utf8'));
const old = pkg.version;
const [maj, min, pat] = old.split('.').map(Number);
let next;
if (kind === 'patch') next = `${maj}.${min}.${pat + 1}`;
else if (kind === 'minor') next = `${maj}.${min + 1}.0`;
else if (kind === 'major') next = `${maj + 1}.0.0`;
else if (/^\d+\.\d+\.\d+$/.test(kind)) next = kind;
else fail(`"${kind}" is not patch, minor, major or a version like 1.44.0.`);
if (next === old) fail(`Already at ${old}.`);

// Split "Fixed: something" into its CHANGELOG section and text
const parsed = notes.map((n) => {
  const m = n.match(/^(added|changed|fixed|removed)\s*:\s*(.+)$/is);
  return m
    ? { section: m[1][0].toUpperCase() + m[1].slice(1).toLowerCase(), text: m[2].trim() }
    : { section: 'Changed', text: n.trim() };
});
const bullets = parsed.map((p) => `- ${p.text}`).join('\n');
const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Australia/Perth' });

const changes = new Map();
const problems = [];

function update(rel, fn) {
  const path = join(ROOT, rel);
  const before = changes.get(rel) ?? readFileSync(path, 'utf8');
  const after = fn(before);
  if (after === before) problems.push(`${rel}: nothing to change – check the version text in it`);
  changes.set(rel, after);
}

function replaceOnce(text, from, to, rel) {
  if (!text.includes(from)) {
    problems.push(`${rel}: couldn't find "${from}"`);
    return text;
  }
  return text.replace(from, to);
}

// Version numbers
update('package.json', (t) => replaceOnce(t, `"version": "${old}"`, `"version": "${next}"`, 'package.json'));
update('src/components/SettingsDrawer.tsx', (t) =>
  replaceOnce(t, `APP_VERSION = '${old}'`, `APP_VERSION = '${next}'`, 'SettingsDrawer.tsx')
);
update('README.md', (t) => replaceOnce(t, `version-${old}-blue`, `version-${next}-blue`, 'README.md'));
for (const rel of ['PROJECT_CONTEXT.md', 'worklog.md']) {
  update(rel, (t) => replaceOnce(t, `**Current Version:** ${old}`, `**Current Version:** ${next}`, rel));
}
for (const rel of ['RC1_Test_Checklist.md', 'docs/RC1_Test_Checklist.md']) {
  update(rel, (t) => {
    const [first, ...rest] = t.split('\n');
    return [replaceOnce(first, old, next, rel), ...rest].join('\n');
  });
}

// "(Current)" history entries: new entry above the old one, which loses its marker
for (const rel of ['README.md', 'PROJECT_CONTEXT.md']) {
  update(rel, (t) => {
    const marker = `### ${old} (Current)`;
    if (!t.includes(marker)) {
      problems.push(`${rel}: couldn't find the heading "${marker}"`);
      return t;
    }
    return t.replace(marker, `### ${next} (Current) - ${title}\n\n${bullets}\n\n### ${old}`);
  });
}

// CHANGELOG entry above the latest one
update('CHANGELOG.md', (t) => {
  const at = t.indexOf('## [');
  if (at < 0) {
    problems.push('CHANGELOG.md: no "## [" entry found');
    return t;
  }
  const body = SECTIONS.filter((s) => parsed.some((p) => p.section === s))
    .map((s) => `### ${s}\n\n${parsed.filter((p) => p.section === s).map((p) => `- ${p.text}`).join('\n')}`)
    .join('\n\n');
  return `${t.slice(0, at)}## [${next}] - ${today}\n\n${body}\n\n---\n\n${t.slice(at)}`;
});

if (problems.length) {
  console.error('Nothing was changed, because:');
  for (const p of problems) console.error(`  ✖ ${p}`);
  process.exit(1);
}

console.log(`${old} → ${next}  (${title})`);
for (const rel of changes.keys()) console.log(`  ${dryRun ? 'would update' : 'updated'} ${rel}`);
if (dryRun) process.exit(0);

for (const [rel, text] of changes) writeFileSync(join(ROOT, rel), text);
execSync('bash scripts/version-check.sh', { cwd: ROOT, stdio: 'inherit' });

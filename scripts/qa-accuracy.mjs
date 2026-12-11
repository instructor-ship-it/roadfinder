#!/usr/bin/env node
/**
 * AI Q&A accuracy check – asks the real Claude each question in
 * src/lib/qa-accuracy-cases.json and checks the answer contains the known facts.
 *
 *   node scripts/qa-accuracy.mjs [--url https://roadfinder.vercel.app] [--model claude-sonnet-5-5]
 *
 * Uses the deployed app's /api/ai/chat with the Claude key in the CLAUDE_API_KEY environment
 * variable (on GitHub: the repository secret CLAUDE_API_KEY). The app has no key of its own –
 * each phone sends its user's key – so the check needs one too. About US$1 a run with Opus, a
 * quarter of that with Sonnet. With no --model the app's default model is used. Exit code 1 if any answer is wrong.
 *
 * Also runs from GitHub: Actions → "Q&A accuracy check" → Run workflow.
 */
import { readFileSync, appendFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const base = (opt('--url') || 'https://roadfinder.vercel.app').replace(/\/$/, '');
const model = opt('--model') || undefined;
const apiKey = (process.env.CLAUDE_API_KEY || '').trim() || undefined;
if (!apiKey) {
  console.error(
    'No Claude key: set CLAUDE_API_KEY (on GitHub add the repository secret CLAUDE_API_KEY:\n' +
      'Settings → Secrets and variables → Actions → New repository secret).'
  );
  process.exit(1);
}

const { cases } = JSON.parse(readFileSync(join(ROOT, 'src/lib/qa-accuracy-cases.json'), 'utf8'));

const rows = [];
let failed = 0;
let cost = 0;

for (const c of cases) {
  process.stdout.write(`${c.id} … `);
  let status = 'PASS';
  let detail = '';
  try {
    const res = await fetch(`${base}/api/ai/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ apiKey, model, messages: [{ role: 'user', content: c.question }] }),
    });
    const data = await res.json();
    if (!data.success) throw new Error(data.error || `HTTP ${res.status}`);
    cost += data.cost?.usd || 0;
    const missing = c.answer.filter((re) => !new RegExp(re, 'i').test(data.answer));
    const sources = (data.sources || []).map((s) => s.docId);
    const src = c.source || {};
    const wanted = src.docIds || (src.docId ? [src.docId] : []);
    const sourceOk = !wanted.length || sources.some((d) => wanted.some((w) => d.startsWith(w)));
    if (missing.length) {
      status = 'FAIL';
      detail = `answer is missing ${missing.join(', ')}`;
    } else if (!sourceOk) {
      status = 'WARN';
      detail = `right answer, but ${wanted.join(' / ')} not among the cited sources`;
    }
    if (status !== 'PASS') detail += ` – answer began: "${data.answer.slice(0, 160).replace(/\s+/g, ' ')}…"`;
  } catch (e) {
    status = 'FAIL';
    detail = `request failed: ${e.message}`;
  }
  if (status === 'FAIL') failed++;
  console.log(status + (detail ? `  ${detail}` : ''));
  rows.push({ c, status, detail });
}

const summary = [
  `## AI Q&A accuracy: ${cases.length - failed}/${cases.length} correct`,
  '',
  `Site: ${base} · model: ${model || 'app default'} · cost about US$${cost.toFixed(3)}`,
  '',
  '| Result | Question | Expected | Notes |',
  '| --- | --- | --- | --- |',
  ...rows.map(
    ({ c, status, detail }) =>
      `| ${status === 'PASS' ? '✅' : status === 'WARN' ? '⚠️' : '❌'} | ${c.question} | ${c.fact} | ${detail.replace(/\|/g, '/')} |`
  ),
].join('\n');

console.log(`\n${cases.length - failed}/${cases.length} correct · about US$${cost.toFixed(3)}`);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n');
process.exit(failed ? 1 : 0);

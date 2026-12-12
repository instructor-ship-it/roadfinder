import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import {
  callClaude,
  pickModel,
  resolveApiKey,
  malformedKeyMessage,
  estimateCostUsd,
} from '@/lib/claude';
import { ALLOWED_IMPLEMENTATION, type TgsEntry } from '@/lib/prestart';

/**
 * Suggest TGS drawings for a work site – POST /api/ai/suggest-tgs
 * Body: { apiKey?, model?, site: string }   (site = facts from the pre-start card, plain text)
 *
 * Claude sees the whole Wheatbelt TMP Rev 7 drawing register plus the TMP's selection
 * checklist (Appendix F) and returns a ranked list. Only drawing numbers that exist in the
 * register and that a BWTM crew may select are passed back to the phone.
 *
 * Returns: { success, summary, suggestions: [{ id, title, page, implementation, role, reason }],
 *            cautions: string[], dropped: string[], model, costUsd }
 */

export const maxDuration = 120;

let registerText: string | null = null;
let registerMap: Map<string, TgsEntry & { category: string }> | null = null;
let checklistText: string | null = null;

function loadTmp() {
  if (registerMap) return;
  const root = process.cwd();
  const index: { category: string; categoryName: string; entries: TgsEntry[] }[] = JSON.parse(
    fs.readFileSync(path.join(root, 'public/library/mrwa/tmp/tgs-index.json'), 'utf8')
  );
  registerMap = new Map();
  const lines: string[] = [];
  for (const c of index) {
    lines.push(`## ${c.category} – ${c.categoryName}`);
    for (const e of c.entries) {
      registerMap.set(e.id, { ...e, category: c.category });
      lines.push(
        `${e.id} | ${e.title} | posted ${e.postedSpeed || '-'} | temp ${e.tempSpeed || '-'} | ${e.implementation || '-'}`
      );
    }
  }
  registerText = lines.join('\n');
  try {
    const part1 = JSON.parse(
      fs.readFileSync(
        path.join(root, 'data/library-text/mrwa-tmp-wheatbelt-0922-part1.json'),
        'utf8'
      )
    );
    checklistText = (part1.pages as { page: number; text: string }[])
      .filter((p) => p.page >= 140 && p.page <= 145)
      .map((p) => p.text)
      .join('\n')
      .slice(0, 16000);
  } catch {
    checklistText = '';
  }
}

const SYSTEM = `You help a Western Australian traffic controller choose generic TGS drawings from Main Roads' Wheatbelt non-complex TMP (0922-01531 Rev 7, July 2026 – July 2027) before leaving the depot.

The crew: static works only, daytime, portable traffic control devices (PTCDs) on main roads, selector holds BWTM with 3+ months installing experience. They may select drawings marked "Independent Works Crew", "TMI with BWTM" or "TMI with 3 Months Experience", never "Additional Planning & Approvals". Distance between TCs is usually fixed at about 100 m because several work vehicles are on site.

Use ONLY drawing numbers from the register provided. Do not invent drawings or requirements. Base choices on the site facts, the register titles (crew distance from live traffic, single lane / overtaking lane / dual lane / intersection, with or without end-of-queue protection, posted and temporary speeds) and the TMP selection checklist. Where facts are missing, say what to check rather than assuming.

Reply with JSON only, no other text:
{"summary": "one or two plain sentences",
 "suggestions": [{"id": "RF-046", "role": "best" | "alternative" | "also needed", "reason": "short reason tied to the site facts"}],
 "cautions": ["short things to check or prepare for"]}
Give at most 6 suggestions, best first. Use "also needed" for drawings used alongside the main one (e.g. end of queue guidance RF-022/023/044, side road insets IS-003/004).`;

export async function POST(request: Request) {
  try {
    const {
      apiKey,
      model: requestedModel,
      site,
    } = (await request.json()) as {
      apiKey?: string;
      model?: string;
      site?: string;
    };
    if (!site || typeof site !== 'string') {
      return NextResponse.json(
        { success: false, error: 'Site details are required' },
        { status: 400 }
      );
    }
    const { key, source: keySource, malformed } = resolveApiKey(apiKey);
    if (!key) {
      return NextResponse.json({
        success: false,
        error: 'No Claude API key is set up – add one in Settings (the same key the AI Q&A uses).',
      });
    }
    if (malformed) {
      return NextResponse.json({ success: false, error: malformedKeyMessage(keySource) });
    }

    loadTmp();
    const model = pickModel(requestedModel);
    const user = `SITE\n${site.slice(0, 3000)}\n\nTGS REGISTER (Wheatbelt TMP Rev 7: id | title | posted speed | temporary speed | implementation)\n${registerText}\n\nTMP APPENDIX F – SELECTION CHECKLIST (text)\n${checklistText}`;

    const result = await callClaude({
      apiKey: key,
      model,
      system: SYSTEM,
      messages: [{ role: 'user', content: user }],
      maxTokens: 4000,
    });
    if (!result.ok) {
      return NextResponse.json({ success: false, error: result.error });
    }

    const parsed = parseReply(result.text);
    if (!parsed) {
      return NextResponse.json({
        success: false,
        error: 'Could not read the suggestion – try again.',
      });
    }

    // Keep only real drawings this crew may select
    const dropped: string[] = [];
    const suggestions: {
      id: string;
      title: string;
      page: number;
      implementation: string | null;
      role: string;
      reason: string;
    }[] = [];
    for (const s of parsed.suggestions || []) {
      const id = String(s.id || '')
        .trim()
        .toUpperCase();
      const entry = registerMap!.get(id);
      if (!entry) {
        dropped.push(`${id || '(blank)'} – not in the TMP Rev 7 register`);
        continue;
      }
      // Guidance drawings (end of queue RF-022/023/044, insets IS-…) go with any setup
      const usable =
        !entry.implementation ||
        entry.implementation === 'Guide' ||
        ALLOWED_IMPLEMENTATION.includes(entry.implementation);
      if (!usable) {
        dropped.push(`${id} – ${entry.implementation} (not for a BWTM crew)`);
        continue;
      }
      if (suggestions.some((x) => x.id === id)) continue;
      suggestions.push({
        id,
        title: entry.title,
        page: entry.page,
        implementation: entry.implementation || null,
        role: ['best', 'alternative', 'also needed'].includes(s.role) ? s.role : 'alternative',
        reason: String(s.reason || '').slice(0, 400),
      });
    }

    return NextResponse.json({
      success: true,
      summary: String(parsed.summary || '').slice(0, 600),
      suggestions,
      cautions: (parsed.cautions || []).map((c: unknown) => String(c).slice(0, 300)).slice(0, 8),
      dropped,
      model,
      costUsd: estimateCostUsd(model, result.usage),
    });
  } catch (e) {
    console.error('[suggest-tgs]', e);
    return NextResponse.json(
      { success: false, error: e instanceof Error ? e.message : 'Suggestion failed' },
      { status: 500 }
    );
  }
}

/** The JSON object in Claude's reply (tolerates a code fence or text around it) */
function parseReply(text: string): {
  summary?: string;
  suggestions?: { id: string; role: string; reason: string }[];
  cautions?: string[];
} | null {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}

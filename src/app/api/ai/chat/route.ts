import { NextResponse } from 'next/server';
import {
  callClaude,
  pickModel,
  resolveApiKey,
  malformedKeyMessage,
  FAST_CLAUDE_MODEL,
  estimateCostUsd,
  type ClaudeUsage,
  type ClaudeMessage,
} from '@/lib/claude';
import {
  searchLibrary,
  libraryAvailable,
  ALERTS_GROUP,
  type LibraryPage,
} from '@/lib/library-search';

/**
 * AI Q&A – answer a question from the document library using Claude
 * POST /api/ai/chat
 * Body: { apiKey?: string, model?: string, messages: {role, content}[], docIds?: string[] }
 *
 * 1. Claude Haiku suggests extra search words for the question (cheap, fast)
 * 2. The library pages that best match are found (src/lib/library-search.ts)
 * 3. The chosen Claude model answers using only those pages, citing them as [S1], [S2]…
 *
 * Returns: { success, answer, sources: [{ n, docId, shortTitle, title, page, url }], model, keySource }
 */

export const maxDuration = 120;

const SYSTEM_PROMPT = `You are the document assistant in the TC Work Zone Locator app, used by traffic controllers and traffic management staff in Western Australia.

Answer the question using ONLY the numbered document excerpts provided ([S1], [S2] …). Each excerpt is one PDF page and shows the document, its type and status.

Rules:
- Every requirement, number or rule you state must come from an excerpt. Put the excerpt number in square brackets straight after it, e.g. "The taper must be at least 60 m [S3]."
- Quote figures exactly as written (distances, speeds, times, spacings) with their units, and include any conditions attached to them (speed zone, road type, day/night, etc.).
- If the excerpts do not answer the question, or only partly answer it, say so plainly. Say what is missing and which document would probably cover it. Do not fill gaps from general knowledge.
- Where an MRWA document and an Austroads document (AGTTM, Quick Guide) differ, give the MRWA requirement first, because it applies on WA roads, and note the difference.
- Treat documents marked draft as proposals, superseded documents as no longer in force and VicRoads documents as Victorian. Say so when you rely on them.
- The traffic management plan (TMP) excerpts are Main Roads' generic, pre-approved non-complex TMP for the Wheatbelt Region (Rev 7, July 2026 – July 2027). Its TGS drawings apply to non-complex works in that region, each limited to the implementation level it states (Independent Works Crew, TMI with 3 Months Experience, TMI with BWTM, Additional Planning & Approvals). When you use a TGS drawing, give its drawing number (e.g. RF-022). Say that it is the Wheatbelt TMP when the question may be about another region.
- Excerpts from MRWA safety alerts (banner alerts) are reports of real incidents on Main Roads work, not requirements. Use them for what happened, why, and the actions and lessons Main Roads gave. Name the alert and its incident date (e.g. "EQ#56820, 17 Feb 2026 [S2]"). Don't present an alert's corrective action as a standard unless a standard excerpt says the same.
- If excerpts conflict, show both and say which document each comes from.
- Be practical and concise. Plain language. Use short paragraphs or a list for steps. Use a small table only when comparing values.
- Do not add a sources list at the end – the app shows the sources.
- This is guidance from the documents, not a substitute for the approved TGS/TMP or a qualified person's judgement; mention that only when the answer is safety-critical.`;

function describeDoc(p: LibraryPage): string {
  const bits = [p.agency, p.type?.replace(/-/g, ' '), p.status].filter(Boolean).join(', ');
  return `${p.title}${bits ? ` (${bits})` : ''}`;
}

async function suggestSearchTerms(
  apiKey: string,
  question: string
): Promise<{ terms: string[]; usage?: ClaudeUsage }> {
  const result = await callClaude({
    apiKey,
    model: FAST_CLAUDE_MODEL,
    maxTokens: 1500,
    timeoutMs: 20_000,
    messages: [
      {
        role: 'user',
        content: `A traffic controller in Western Australia asked: "${question}"

List 6-12 search words or short phrases that would appear in Australian temporary traffic management documents (Austroads AGTTM, Main Roads WA Code of Practice, WHS laws) on the pages that answer this, or in Main Roads WA safety incident alerts about it. Include technical terms and synonyms (e.g. "taper", "lateral shift", "TGS", "traffic guidance scheme", "advance warning", "sign spacing").

Reply with only a JSON array of strings.`,
      },
    ],
  });
  if (!result.ok) return { terms: [] };
  const match = result.text.match(/\[[\s\S]*\]/);
  if (!match) return { terms: [], usage: result.usage };
  try {
    const arr = JSON.parse(match[0]);
    const terms = Array.isArray(arr)
      ? arr.filter((t: unknown) => typeof t === 'string').slice(0, 15)
      : [];
    return { terms, usage: result.usage };
  } catch {
    return { terms: [], usage: result.usage };
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      apiKey,
      model: requestedModel,
      messages,
      docIds,
      siteContext: rawSite,
    } = body as {
      apiKey?: string;
      model?: string;
      messages?: ClaudeMessage[];
      docIds?: string[];
      /** "Ask about this site": road, SLKs, speeds etc. from the work zone report */
      siteContext?: string;
    };
    // Site details help Claude pick the right table rows; they are not used for the search,
    // where a road name would only add noise
    const siteContext =
      typeof rawSite === 'string' ? rawSite.replace(/\s+/g, ' ').trim().slice(0, 600) : '';

    if (!Array.isArray(messages) || messages.length === 0) {
      return NextResponse.json(
        { success: false, error: 'A question is required' },
        { status: 400 }
      );
    }

    const { key, source: keySource, malformed } = resolveApiKey(apiKey);
    if (!key) {
      return NextResponse.json(
        {
          success: false,
          error:
            'No Claude API key is set up. Add one in Settings, or ask the app owner to set ANTHROPIC_API_KEY.',
        },
        { status: 400 }
      );
    }

    if (malformed) {
      return NextResponse.json({
        success: false,
        error: malformedKeyMessage(keySource),
        keySource,
      });
    }

    const model = pickModel(requestedModel);
    const history = messages
      .filter((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
      .slice(-6);
    const lastUserIdx = history.map((m) => m.role).lastIndexOf('user');
    const lastContent = lastUserIdx >= 0 ? history[lastUserIdx].content : '';
    const question = typeof lastContent === 'string' ? lastContent.trim() : '';
    if (!question) {
      return NextResponse.json(
        { success: false, error: 'A question is required' },
        { status: 400 }
      );
    }

    // Find the pages that matter
    let pages: LibraryPage[] = [];
    let searchUsage: ClaudeUsage | undefined;
    if (libraryAvailable()) {
      const suggested = await suggestSearchTerms(key, question);
      searchUsage = suggested.usage;
      pages = searchLibrary(question, suggested.terms, Array.isArray(docIds) ? docIds : []);
    }

    const excerpts = pages.length
      ? pages
          .map((p, i) => `[S${i + 1}] ${describeDoc(p)} — page ${p.page}\n${p.text}`)
          .join('\n\n---\n\n')
      : '(No matching pages were found in the library.)';

    const userTurn: ClaudeMessage = {
      role: 'user',
      content: `Document excerpts:\n\n${excerpts}\n\n===\n\n${
        siteContext
          ? `The question is about this site (from the app's work zone report): ${siteContext}\nUse these details to pick the right figures (e.g. the row for this speed), and say which you used.\n\n`
          : ''
      }Question: ${question}`,
    };
    // Earlier turns of the conversation (must start with a user turn)
    const priorTurns = history.slice(0, lastUserIdx);
    while (priorTurns.length && priorTurns[0].role !== 'user') priorTurns.shift();

    const result = await callClaude({
      apiKey: key,
      model,
      system: SYSTEM_PROMPT,
      messages: [...priorTurns, userTurn],
      maxTokens: 8000,
    });

    if (!result.ok) {
      return NextResponse.json({
        success: false,
        error: result.error,
        needsCredits: result.needsCredits,
        invalidKey: result.invalidKey,
        keySource,
      });
    }

    // Only list the pages Claude actually cited
    const cited = new Set<number>();
    for (const m of result.text.matchAll(/\[S(\d+)\]/g)) cited.add(Number(m[1]));
    const sources = pages
      .map((p, i) => ({
        n: i + 1,
        docId: p.docId,
        shortTitle: p.shortTitle,
        title: p.title,
        page: p.page,
        url: `/library/viewer/${p.docId}/${p.page}`,
        isAlert: p.group === ALERTS_GROUP,
      }))
      .filter((s) => cited.has(s.n));

    // Tokens and estimated cost for this question (search-term step + answer)
    const inputTokens = (searchUsage?.input_tokens || 0) + (result.usage?.input_tokens || 0);
    const outputTokens = (searchUsage?.output_tokens || 0) + (result.usage?.output_tokens || 0);
    const costUsd =
      estimateCostUsd(FAST_CLAUDE_MODEL, searchUsage) + estimateCostUsd(model, result.usage);

    return NextResponse.json({
      success: true,
      answer: result.text,
      cost: { inputTokens, outputTokens, usd: Math.round(costUsd * 10000) / 10000 },
      sources,
      pagesSearched: pages.length,
      model: result.model || model,
      keySource,
      usage: result.usage,
    });
  } catch (error) {
    console.error('AI chat error:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}

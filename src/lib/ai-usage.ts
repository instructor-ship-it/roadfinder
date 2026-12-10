/**
 * Running total of Claude usage on this device (client side)
 *
 * Costs are estimates worked out from the token counts Claude returns and the
 * list prices in src/lib/claude.ts. The exact figure and the remaining credit
 * are on the Claude Console: platform.claude.com/settings/billing.
 *
 * @module lib/ai-usage
 */

const STORAGE_KEY = 'claude_usage';

export interface UsagePeriod {
  key: string; // '2026-12-10' for a day, '2026-12' for a month
  questions: number;
  inputTokens: number;
  outputTokens: number;
  usd: number;
}

export interface AiUsageTotals {
  today: UsagePeriod;
  month: UsagePeriod;
  allTime: UsagePeriod;
}

export interface QuestionCost {
  inputTokens: number;
  outputTokens: number;
  usd: number;
}

function dayKey(d = new Date()): string {
  return d.toLocaleDateString('en-CA'); // YYYY-MM-DD in local time
}
function monthKey(d = new Date()): string {
  return dayKey(d).slice(0, 7);
}
function empty(key: string): UsagePeriod {
  return { key, questions: 0, inputTokens: 0, outputTokens: 0, usd: 0 };
}

export function getAiUsage(): AiUsageTotals {
  const fresh: AiUsageTotals = {
    today: empty(dayKey()),
    month: empty(monthKey()),
    allTime: empty('all'),
  };
  if (typeof window === 'undefined') return fresh;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fresh;
    const saved = JSON.parse(raw) as AiUsageTotals;
    return {
      today: saved.today?.key === dayKey() ? saved.today : fresh.today,
      month: saved.month?.key === monthKey() ? saved.month : fresh.month,
      allTime: saved.allTime || fresh.allTime,
    };
  } catch {
    return fresh;
  }
}

export function addAiUsage(cost: QuestionCost): AiUsageTotals {
  const totals = getAiUsage();
  for (const p of [totals.today, totals.month, totals.allTime]) {
    p.questions += 1;
    p.inputTokens += cost.inputTokens || 0;
    p.outputTokens += cost.outputTokens || 0;
    p.usd += cost.usd || 0;
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(totals));
  } catch {
    // ignore
  }
  return totals;
}

export function resetAiUsage(): AiUsageTotals {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  return getAiUsage();
}

export function formatUsd(usd: number): string {
  if (usd > 0 && usd < 0.01) return 'under 1¢';
  return `US$${usd.toFixed(2)}`;
}

export function formatTokens(n: number): string {
  return n.toLocaleString('en-AU');
}

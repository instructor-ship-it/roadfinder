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

/** Balance the user typed in from the Claude Console, and the spend total at that moment */
export interface CreditBaseline {
  balanceUsd: number;
  setAt: string; // ISO time
  spentAtSet: number; // allTime.usd when the balance was entered
}

export interface AiUsageTotals {
  today: UsagePeriod;
  month: UsagePeriod;
  allTime: UsagePeriod;
  credit?: CreditBaseline | null;
}

export interface CreditEstimate {
  balanceUsd: number;
  spentSinceUsd: number;
  remainingUsd: number;
  percentLeft: number; // 0–100
  setAt: string;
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
      credit: saved.credit || null,
    };
  } catch {
    return fresh;
  }
}

function save(totals: AiUsageTotals): AiUsageTotals {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(totals));
  } catch {
    // ignore
  }
  return totals;
}

/** Record the balance shown on platform.claude.com → Settings → Billing */
export function setCreditBalance(balanceUsd: number | null): AiUsageTotals {
  const totals = getAiUsage();
  totals.credit =
    balanceUsd && balanceUsd > 0
      ? { balanceUsd, setAt: new Date().toISOString(), spentAtSet: totals.allTime.usd }
      : null;
  return save(totals);
}

/** Estimated credit left: entered balance minus what this phone has spent since */
export function getCreditEstimate(totals: AiUsageTotals = getAiUsage()): CreditEstimate | null {
  const c = totals.credit;
  if (!c || !(c.balanceUsd > 0)) return null;
  const spentSinceUsd = Math.max(0, totals.allTime.usd - c.spentAtSet);
  const remainingUsd = Math.max(0, c.balanceUsd - spentSinceUsd);
  return {
    balanceUsd: c.balanceUsd,
    spentSinceUsd,
    remainingUsd,
    percentLeft: Math.round((remainingUsd / c.balanceUsd) * 100),
    setAt: c.setAt,
  };
}

export function addAiUsage(cost: QuestionCost): AiUsageTotals {
  const totals = getAiUsage();
  for (const p of [totals.today, totals.month, totals.allTime]) {
    p.questions += 1;
    p.inputTokens += cost.inputTokens || 0;
    p.outputTokens += cost.outputTokens || 0;
    p.usd += cost.usd || 0;
  }
  return save(totals);
}

/** Clear the spend totals but keep the credit estimate (re-based on what is left now) */
export function resetAiUsage(): AiUsageTotals {
  const estimate = getCreditEstimate();
  const fresh: AiUsageTotals = {
    today: empty(dayKey()),
    month: empty(monthKey()),
    allTime: empty('all'),
    credit: estimate
      ? { balanceUsd: estimate.remainingUsd, setAt: new Date().toISOString(), spentAtSet: 0 }
      : null,
  };
  return save(fresh);
}

export function formatUsd(usd: number): string {
  if (usd > 0 && usd < 0.01) return 'under 1¢';
  return `US$${usd.toFixed(2)}`;
}

export function formatTokens(n: number): string {
  return n.toLocaleString('en-AU');
}

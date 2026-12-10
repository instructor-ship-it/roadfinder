/**
 * Claude API helper (server only)
 *
 * Small wrapper around the Claude Messages API using fetch, so no SDK is needed.
 * The API key comes from the ANTHROPIC_API_KEY environment variable (set in Vercel)
 * or, if that is not set, from a key the user saved on their device.
 *
 * Docs: https://platform.claude.com/docs/en/api/overview
 *
 * @module lib/claude
 */

const CLAUDE_BASE_URL = (process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com').replace(/\/$/, '');
export const CLAUDE_API_URL = `${CLAUDE_BASE_URL}/v1/messages`;
export const CLAUDE_API_VERSION = '2026-10-21';

/** Models the app lets the user choose from */
export const CLAUDE_MODELS = {
  'claude-opus-5-5': 'Claude Opus 5.5 – most accurate',
  'claude-sonnet-5-5': 'Claude Sonnet 5.5 – balanced',
  'claude-haiku-5-5': 'Claude Haiku 5.5 – fastest, lowest cost',
} as const;

export type ClaudeModel = keyof typeof CLAUDE_MODELS;

export const DEFAULT_CLAUDE_MODEL: ClaudeModel = 'claude-opus-5-5';
/** Used for quick helper steps (search terms, key test) */
export const FAST_CLAUDE_MODEL: ClaudeModel = 'claude-haiku-5-5';

export function pickModel(requested?: string | null): ClaudeModel {
  if (requested && requested in CLAUDE_MODELS) return requested as ClaudeModel;
  const fromEnv = process.env.CLAUDE_MODEL;
  if (fromEnv && fromEnv in CLAUDE_MODELS) return fromEnv as ClaudeModel;
  return DEFAULT_CLAUDE_MODEL;
}

/** Server key wins; otherwise the key sent from the device */
export function resolveApiKey(deviceKey?: string | null): { key: string | null; source: 'server' | 'device' | null } {
  const server = process.env.ANTHROPIC_API_KEY?.trim();
  if (server) return { key: server, source: 'server' };
  const device = deviceKey?.trim();
  if (device) return { key: device, source: 'device' };
  return { key: null, source: null };
}

export type ClaudeContentBlock =
  | { type: 'text'; text: string }
  | {
      type: 'image';
      source: { type: 'base64'; media_type: 'image/jpeg' | 'image/png'; data: string };
    };

export interface ClaudeMessage {
  role: 'user' | 'assistant';
  content: string | ClaudeContentBlock[];
}

export interface ClaudeResult {
  ok: boolean;
  text: string;
  error?: string;
  needsCredits?: boolean;
  invalidKey?: boolean;
  usage?: { input_tokens?: number; output_tokens?: number };
  model?: string;
}

/** Turn an API error into a message a user can act on */
function explainError(status: number, body: string): ClaudeResult {
  let message = '';
  let type = '';
  try {
    const json = JSON.parse(body);
    message = json?.error?.message || '';
    type = json?.error?.type || '';
  } catch {
    message = body.slice(0, 200);
  }

  if (status === 401 || type === 'authentication_error') {
    return { ok: false, text: '', invalidKey: true, error: 'The Claude API key was not accepted. Check it was copied correctly.' };
  }
  if (/credit balance/i.test(message) || type === 'billing_error') {
    return {
      ok: false,
      text: '',
      needsCredits: true,
      error: 'The Claude account has run out of credit. Add credit at platform.claude.com (Settings → Billing).',
    };
  }
  if (status === 403 || type === 'permission_error') {
    return { ok: false, text: '', error: 'This API key does not have access to that Claude model.' };
  }
  if (status === 429 || type === 'rate_limit_error') {
    return { ok: false, text: '', error: 'Too many questions at once – wait a minute and try again.' };
  }
  if (status === 529 || status >= 500 || type === 'overloaded_error') {
    return { ok: false, text: '', error: 'Claude is busy right now – try again in a moment.' };
  }
  return { ok: false, text: '', error: message || `Claude API error ${status}` };
}

export async function callClaude(opts: {
  apiKey: string;
  model: ClaudeModel;
  system?: string;
  messages: ClaudeMessage[];
  maxTokens?: number;
  timeoutMs?: number;
}): Promise<ClaudeResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs ?? 110_000);
  try {
    const res = await fetch(CLAUDE_API_URL, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'content-type': 'application/json',
        'x-api-key': opts.apiKey,
        'anthropic-version': CLAUDE_API_VERSION,
      },
      body: JSON.stringify({
        model: opts.model,
        max_tokens: opts.maxTokens ?? 8000,
        ...(opts.system ? { system: opts.system } : {}),
        messages: opts.messages,
      }),
    });

    const body = await res.text();
    if (!res.ok) return explainError(res.status, body);

    const data = JSON.parse(body);
    // Keep only the text blocks (skip thinking blocks)
    const text = (data.content || [])
      .filter((b: { type: string }) => b.type === 'text')
      .map((b: { text: string }) => b.text)
      .join('\n')
      .trim();

    return { ok: true, text, usage: data.usage, model: data.model };
  } catch (e) {
    if (e instanceof Error && e.name === 'AbortError') {
      return { ok: false, text: '', error: 'Claude took too long to answer – try again, or pick a faster model.' };
    }
    return { ok: false, text: '', error: e instanceof Error ? e.message : 'Could not reach Claude' };
  } finally {
    clearTimeout(timer);
  }
}

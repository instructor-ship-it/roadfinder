/**
 * Claude AI settings stored on the device (client side)
 *
 * The old z.ai key ('ai_api_key') is not reused – it would not work with Claude.
 *
 * @module lib/ai-settings
 */

export const CLAUDE_KEY_STORAGE = 'claude_api_key';
export const CLAUDE_MODEL_STORAGE = 'claude_model';

export const CLAUDE_MODEL_OPTIONS = [
  {
    id: 'claude-opus-5-5',
    label: 'Opus 5.5',
    hint: 'Most accurate – best for checking requirements',
  },
  { id: 'claude-sonnet-5-5', label: 'Sonnet 5.5', hint: 'Balanced speed and accuracy' },
  { id: 'claude-haiku-5-5', label: 'Haiku 5.5', hint: 'Fastest, lowest cost' },
] as const;

export const DEFAULT_MODEL_ID = 'claude-opus-5-5';

function read(key: string): string {
  if (typeof window === 'undefined') return '';
  try {
    return localStorage.getItem(key) || '';
  } catch {
    return '';
  }
}

function write(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (value) localStorage.setItem(key, value);
    else localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

/** Strip anything that can't be in a key (emoji, spaces, quotes picked up when copying) */
export const cleanKey = (key: string) => key.replace(/[^A-Za-z0-9_-]/g, '');
export const setClaudeKey = (key: string) => write(CLAUDE_KEY_STORAGE, cleanKey(key));
export const getClaudeKey = () => cleanKey(read(CLAUDE_KEY_STORAGE));
export const getClaudeModel = () => read(CLAUDE_MODEL_STORAGE) || DEFAULT_MODEL_ID;
export const setClaudeModel = (model: string) => write(CLAUDE_MODEL_STORAGE, model);

export interface AiServerStatus {
  serverKey: boolean;
}

/** Ask the server whether a Claude key is set there (ANTHROPIC_API_KEY) */
export async function fetchAiServerStatus(): Promise<AiServerStatus> {
  try {
    const res = await fetch('/api/ai/verify', { cache: 'no-store' });
    if (!res.ok) return { serverKey: false };
    const data = await res.json();
    return { serverKey: Boolean(data.serverKey) };
  } catch {
    return { serverKey: false };
  }
}

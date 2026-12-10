import { NextResponse } from 'next/server';
import {
  callClaude,
  resolveApiKey,
  malformedKeyMessage,
  FAST_CLAUDE_MODEL,
  CLAUDE_MODELS,
  pickModel,
} from '@/lib/claude';

/**
 * Claude connection status and key test
 *
 * GET  /api/ai/verify → { serverKey: boolean, defaultModel, models }
 *      Tells the app whether a key is set on the server (ANTHROPIC_API_KEY),
 *      so phones don't need their own key.
 *
 * POST /api/ai/verify  Body: { apiKey?: string }
 *      Sends a tiny request to Claude to check the key works.
 */

export async function GET() {
  return NextResponse.json({
    serverKey: Boolean(process.env.ANTHROPIC_API_KEY?.trim()),
    defaultModel: pickModel(null),
    models: CLAUDE_MODELS,
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const { key, source, malformed } = resolveApiKey(body?.apiKey);

    if (!key) {
      return NextResponse.json({ success: false, error: 'API key is required' });
    }

    if (malformed) {
      return NextResponse.json({
        success: false,
        error: malformedKeyMessage(source),
        keySource: source,
      });
    }

    const result = await callClaude({
      apiKey: key,
      model: FAST_CLAUDE_MODEL,
      maxTokens: 200,
      timeoutMs: 30_000,
      messages: [{ role: 'user', content: 'Reply with the words: Connection successful' }],
    });

    if (!result.ok) {
      return NextResponse.json({
        success: false,
        error: result.error,
        needsCredits: result.needsCredits,
        validKey: result.needsCredits ? true : undefined,
        keySource: source,
      });
    }

    return NextResponse.json({
      success: true,
      message: 'Connection successful',
      model: result.model,
      keySource: source,
    });
  } catch (error) {
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}

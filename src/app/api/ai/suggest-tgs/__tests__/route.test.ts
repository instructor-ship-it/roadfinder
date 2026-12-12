import { describe, it, expect, vi, afterEach } from 'vitest';
import { POST } from '../route';

afterEach(() => vi.unstubAllGlobals());

const req = (body: object) =>
  new Request('http://x/api/ai/suggest-tgs', { method: 'POST', body: JSON.stringify(body) });

describe('/api/ai/suggest-tgs', () => {
  it('keeps only real drawings a BWTM crew may select', async () => {
    let sent: any = null;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (_url: string, init: any) => {
        sent = JSON.parse(init.body);
        const reply = {
          summary: 'Single lane reversible flow near the centre line.',
          suggestions: [
            { id: 'RF-046', role: 'best', reason: 'Within 1.2 m, 110 km/h' },
            { id: 'RF-999', role: 'alternative', reason: 'made up' },
            { id: 'LC-008', role: 'alternative', reason: 'needs approvals' },
            { id: 'rf-022', role: 'also needed', reason: 'end of queue at 110' },
          ],
          cautions: ['Check sight distance to PREPARE TO STOP'],
        };
        return new Response(
          JSON.stringify({
            content: [{ type: 'text', text: '```json\n' + JSON.stringify(reply) + '\n```' }],
            usage: { input_tokens: 12000, output_tokens: 400 },
            model: 'claude-haiku-5-5',
          })
        );
      })
    );
    const res = await POST(
      req({
        apiKey: 'sk-ant-api03-' + 'x'.repeat(90),
        model: 'claude-haiku-5-5',
        site: 'Road: H005 SLK 100',
      })
    );
    const data = await res.json();
    expect(data.success).toBe(true);
    expect(data.suggestions.map((s: any) => s.id)).toEqual(['RF-046', 'RF-022']);
    expect(data.suggestions[0]).toMatchObject({ role: 'best', page: 335 });
    expect(data.dropped.join(' ')).toMatch(/RF-999 – not in the TMP/);
    expect(data.cautions).toHaveLength(1);
    // Claude was given the whole register and the selection checklist
    expect(sent.model).toBe('claude-haiku-5-5');
    expect(sent.messages[0].content).toMatch(/RF-046 \|/);
    expect(sent.messages[0].content).toMatch(/Selection Checklist/i);
  });

  it('needs a key', async () => {
    vi.stubEnv('ANTHROPIC_API_KEY', '');
    const data = await (await POST(req({ site: 'x' }))).json();
    expect(data.success).toBe(false);
    expect(data.error).toMatch(/Claude API key/);
    vi.unstubAllEnvs();
  });
});

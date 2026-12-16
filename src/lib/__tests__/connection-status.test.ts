import { describe, it, expect, vi } from 'vitest';
import {
  SERVICE_CHECKS,
  runCheck,
  runAllChecks,
  describeResult,
  SLOW_MS,
} from '../connection-status';

const reply = (status: number, body: string) =>
  vi.fn(async () => ({ status, text: async () => body }) as unknown as Response);

const mrwaSpeed = SERVICE_CHECKS.find((c) => c.id === 'mrwa-speed')!;
const claude = SERVICE_CHECKS.find((c) => c.id === 'claude')!;

describe('connection status checks', () => {
  it('a working ArcGIS layer is green', async () => {
    const r = await runCheck(mrwaSpeed, reply(200, '{"features":[{"attributes":{}}]}'));
    expect(r.state).toBe('ok');
  });

  it('an ArcGIS error reply is red and says what the app uses instead', async () => {
    const r = await runCheck(mrwaSpeed, reply(200, '{"error":{"code":500}}'));
    expect(r.state).toBe('down');
    expect(r.detail).toContain("app's copy of the speed zones");
  });

  it('no answer is red', async () => {
    const failing = vi.fn(async () => {
      throw new TypeError('fetch failed');
    });
    const r = await runCheck(mrwaSpeed, failing as unknown as typeof fetch);
    expect(r.state).toBe('down');
    expect(r.ms).toBeNull();
  });

  it('Claude answering 401 without a key counts as up (no key sent, no cost)', async () => {
    const f = reply(401, '{"type":"error"}');
    const r = await runCheck(claude, f);
    expect(r.state).toBe('ok');
    const init = (f.mock.calls[0] as unknown[])[1] as RequestInit;
    expect(JSON.stringify(init.headers)).not.toMatch(/x-api-key|authorization/i);
  });

  it('slow answers are amber', () => {
    expect(describeResult({}, true, SLOW_MS + 1).state).toBe('slow');
    expect(describeResult({}, true, 200).state).toBe('ok');
  });

  it('checks every service', async () => {
    const all = await runAllChecks(reply(200, '{"features":[]} temperature_2m'));
    expect(all.map((r) => r.id)).toEqual(SERVICE_CHECKS.map((c) => c.id));
  });
});

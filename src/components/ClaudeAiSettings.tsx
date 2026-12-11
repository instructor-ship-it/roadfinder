'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  CLAUDE_MODEL_OPTIONS,
  cleanKey,
  fetchAiServerStatus,
  getClaudeKey,
  getClaudeModel,
  setClaudeKey,
  setClaudeModel,
} from '@/lib/ai-settings';
import {
  getCreditEstimate,
  setCreditBalance,
  formatMoney,
  getCurrencyPrefs,
  setCurrencyPrefs,
  currencySymbol,
  toUsd,
  DEFAULT_AUD_PER_USD,
  type CreditEstimate,
  type CurrencyPrefs,
} from '@/lib/ai-usage';

interface Props {
  /** Called after the key or model changes, with whether Claude can now be used */
  onChange?: (ready: boolean) => void;
  /** Change this number to make the credit estimate re-read the totals */
  usageVersion?: number;
  /** Called after the credit balance is set or cleared */
  onCreditChange?: () => void;
}

function CreditBar({ est, prefs }: { est: CreditEstimate; prefs: CurrencyPrefs }) {
  const colour =
    est.percentLeft <= 15 ? 'bg-red-500' : est.percentLeft <= 40 ? 'bg-amber-500' : 'bg-green-500';
  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span className="text-white font-semibold">
          About {formatMoney(est.remainingUsd, prefs)} left ({est.percentLeft}%)
        </span>
        <span className="text-gray-400">of {formatMoney(est.balanceUsd, prefs)}</span>
      </div>
      <div className="h-2 rounded bg-gray-700 overflow-hidden">
        <div className={`h-full ${colour}`} style={{ width: `${est.percentLeft}%` }} />
      </div>
      <p className="text-[11px] text-gray-500 mt-1">
        Balance entered{' '}
        {new Date(est.setAt).toLocaleDateString('en-AU', { day: 'numeric', month: 'short' })}; about{' '}
        {formatMoney(est.spentSinceUsd, prefs)} used on this phone since.
      </p>
    </div>
  );
}

/**
 * Claude AI settings: shows whether a server key is set up, lets the user
 * pick the model, and (if there is no server key) enter and test their own key.
 * Used on the Settings page, in the Settings drawer and on the Q&A page.
 */
export function ClaudeAiSettings({ onChange, usageVersion = 0, onCreditChange }: Props) {
  const [serverKey, setServerKey] = useState<boolean | null>(null);
  const [key, setKey] = useState('');
  const [model, setModel] = useState('claude-opus-5-5');
  const [testing, setTesting] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [credit, setCredit] = useState<CreditEstimate | null>(null);
  const [balanceInput, setBalanceInput] = useState('');
  const [editingBalance, setEditingBalance] = useState(false);
  const [prefs, setPrefs] = useState<CurrencyPrefs>({
    currency: 'AUD',
    audPerUsd: DEFAULT_AUD_PER_USD,
  });
  const [rateInput, setRateInput] = useState(String(DEFAULT_AUD_PER_USD));

  useEffect(() => {
    const p = getCurrencyPrefs();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads data that only exists in the browser (storage, database or network) once the page is showing
    setPrefs(p);
    setRateInput(String(p.audPerUsd));
  }, []);

  const changeCurrency = (next: CurrencyPrefs) => {
    setPrefs(next);
    setCurrencyPrefs(next);
    onCreditChange?.();
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads data that only exists in the browser (storage, database or network) once the page is showing
    setCredit(getCreditEstimate());
  }, [usageVersion]);

  const saveBalance = () => {
    const value = parseFloat(balanceInput.replace(/[^0-9.]/g, ''));
    if (!(value > 0)) return;
    setCreditBalance(toUsd(value, prefs));
    setCredit(getCreditEstimate());
    setBalanceInput('');
    setEditingBalance(false);
    onCreditChange?.();
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads data that only exists in the browser (storage, database or network) once the page is showing
    setKey(getClaudeKey());
    setModel(getClaudeModel());
    fetchAiServerStatus().then((s) => {
      setServerKey(s.serverKey);
      onChange?.(s.serverKey || Boolean(getClaudeKey()));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = () => {
    const cleaned = cleanKey(key);
    if (cleaned && !cleaned.startsWith('sk-ant-')) {
      setMessage({
        ok: false,
        text: '✗ That doesn’t look like a Claude key – it should start with sk-ant-. Copy it again from platform.claude.com.',
      });
      return;
    }
    setClaudeKey(cleaned);
    setKey(cleaned);
    setMessage({ ok: true, text: cleaned ? 'Key saved on this device.' : 'Key removed.' });
    onChange?.(Boolean(serverKey) || Boolean(cleaned));
  };

  const test = async () => {
    setTesting(true);
    setMessage(null);
    try {
      const res = await fetch('/api/ai/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: serverKey ? undefined : cleanKey(key) }),
      });
      const data = await res.json();
      setMessage(
        data.success
          ? { ok: true, text: '✓ Claude is connected and working.' }
          : { ok: false, text: `✗ ${data.error || 'Connection failed'}` }
      );
    } catch {
      setMessage({ ok: false, text: '✗ No connection – check your signal.' });
    } finally {
      setTesting(false);
    }
  };

  const changeModel = (id: string) => {
    setModel(id);
    setClaudeModel(id);
  };

  return (
    <div className="space-y-3">
      {/* Status */}
      {serverKey === null ? (
        <p className="text-xs text-gray-400">Checking Claude setup…</p>
      ) : serverKey ? (
        <p className="text-xs text-green-300 bg-green-900/30 border border-green-800 rounded p-2">
          ✓ Claude is set up for everyone using this app – no key needed on this phone.
        </p>
      ) : (
        <p className="text-xs text-gray-300">
          Enter a Claude API key from <span className="text-cyan-400">platform.claude.com</span>{' '}
          (API Keys). It is kept on this device only.
        </p>
      )}

      {/* Model */}
      <div>
        <label className="block text-xs text-gray-400 mb-1">Claude model</label>
        <div className="space-y-1" role="radiogroup" aria-label="Claude model">
          {CLAUDE_MODEL_OPTIONS.map((o) => (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={model === o.id}
              onClick={() => changeModel(o.id)}
              className={`w-full text-left px-3 py-2 rounded border text-sm transition-colors ${
                model === o.id
                  ? 'bg-cyan-900/40 border-cyan-600 text-white'
                  : 'bg-gray-800 border-gray-700 text-gray-300 hover:bg-gray-700'
              }`}
            >
              <span className="font-medium">{o.label}</span>
              <span className="block text-xs text-gray-400">{o.hint}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Device key (only when the server has none) */}
      {serverKey === false && (
        <div className="space-y-2">
          <input
            type="password"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="Claude API key (sk-ant-…)"
            autoComplete="off"
            className="w-full px-3 py-2 rounded bg-gray-800 border border-gray-700 text-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500"
          />
          <div className="flex gap-2">
            <Button onClick={save} className="flex-1 bg-cyan-600 hover:bg-cyan-700 h-9">
              Save Key
            </Button>
            <Button
              onClick={test}
              disabled={testing || !key.trim()}
              className="bg-gray-700 hover:bg-gray-600 h-9"
            >
              {testing ? 'Testing…' : 'Test'}
            </Button>
          </div>
          <p className="text-xs text-amber-500/80">⚠️ Only save a key on a phone you trust.</p>
        </div>
      )}

      {serverKey && (
        <Button
          onClick={test}
          disabled={testing}
          className="w-full bg-gray-700 hover:bg-gray-600 h-9"
        >
          {testing ? 'Testing…' : 'Test Claude connection'}
        </Button>
      )}

      {message && (
        <p className={`text-xs ${message.ok ? 'text-green-300' : 'text-red-300'}`}>
          {message.text}
        </p>
      )}

      {/* Credit balance */}
      <div className="pt-3 border-t border-gray-700 space-y-2">
        <label className="block text-xs text-gray-400">Claude credit left (estimate)</label>

        {/* Currency */}
        <div className="flex items-center gap-2 text-xs">
          <span className="text-gray-400">Show amounts in</span>
          {(['AUD', 'USD'] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => changeCurrency({ ...prefs, currency: c })}
              className={`px-2 py-1 rounded border ${
                prefs.currency === c
                  ? 'bg-cyan-900/40 border-cyan-600 text-white'
                  : 'bg-gray-800 border-gray-700 text-gray-300'
              }`}
            >
              {c === 'AUD' ? 'A$ (AUD)' : 'US$ (USD)'}
            </button>
          ))}
        </div>
        {prefs.currency === 'AUD' && (
          <div className="text-xs text-gray-400">
            <div className="flex items-center gap-2 whitespace-nowrap">
              <span>Exchange rate: 1 US$ =</span>
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.5"
                value={rateInput}
                onChange={(e) => setRateInput(e.target.value)}
                onBlur={() => {
                  const r = parseFloat(rateInput);
                  if (r > 0.5 && r < 5) changeCurrency({ ...prefs, audPerUsd: r });
                  else setRateInput(String(prefs.audPerUsd));
                }}
                className="w-16 px-2 py-1 rounded bg-gray-800 border border-gray-700 text-white focus:outline-none focus:ring-2 focus:ring-cyan-500"
              />
              <span>A$</span>
            </div>
            <p className="text-[11px] text-gray-500 mt-1">
              Claude’s prices are set in US$, so costs are converted at this rate.
            </p>
          </div>
        )}
        {credit && !editingBalance ? (
          <>
            <CreditBar est={credit} prefs={prefs} />
            <button
              type="button"
              onClick={() => setEditingBalance(true)}
              className="text-xs text-cyan-400 underline"
            >
              Update balance
            </button>
          </>
        ) : (
          <>
            <p className="text-xs text-gray-400">
              Type the credit balance shown at platform.claude.com → Settings → Billing. The app
              then subtracts what each question costs.
            </p>
            <div className="flex gap-2">
              <div className="flex-1 flex items-center rounded bg-gray-800 border border-gray-700 focus-within:ring-2 focus-within:ring-cyan-500">
                <span className="pl-3 text-sm text-gray-400">{currencySymbol(prefs)}</span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  value={balanceInput}
                  onChange={(e) => setBalanceInput(e.target.value)}
                  placeholder="e.g. 10.00"
                  className="flex-1 min-w-0 px-2 py-2 bg-transparent text-white text-sm focus:outline-none"
                />
              </div>
              <Button
                onClick={saveBalance}
                disabled={!(parseFloat(balanceInput) > 0)}
                className="bg-cyan-600 hover:bg-cyan-700 h-9"
              >
                Set
              </Button>
              {credit && (
                <Button
                  onClick={() => setEditingBalance(false)}
                  className="bg-gray-700 hover:bg-gray-600 h-9"
                >
                  Cancel
                </Button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default ClaudeAiSettings;

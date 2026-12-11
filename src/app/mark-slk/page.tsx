'use client';

import { useState, useEffect, useCallback } from 'react';
import { MobileNav, MobilePage } from '@/components/ui/mobile-nav';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { toastSuccess, toastError, toastInfo } from '@/hooks/use-toast';
import { findRoadNearGps } from '@/lib/offline-db';
import {
  type SlkMark,
  type SlkMarksState,
  type SlkSide,
  getSlkMarksState,
  saveSlkMarksState,
  newMarkId,
  sideLabel,
  formatMarkTime,
  mapsLink,
  buildShareText,
  buildSmsUrl,
  buildEmailUrl,
} from '@/lib/slk-marks-storage';
import { MapPin, MessageSquare, Mail, Share2, Copy, Trash2, Pencil, Plus } from 'lucide-react';

interface RoadLookup {
  road_id: string;
  road_name: string;
  slk: number;
}

/** Look up road + SLK: online MRWA service first, offline data as fallback. */
async function lookupRoad(lat: number, lon: number): Promise<RoadLookup | null> {
  if (typeof navigator === 'undefined' || navigator.onLine) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(`/api/gps?lat=${lat}&lon=${lon}`, { signal: controller.signal });
      clearTimeout(timer);
      if (res.ok) {
        const data = await res.json();
        if (data && data.road_id && typeof data.slk === 'number') {
          return {
            road_id: data.road_id,
            road_name: data.road_name || '',
            slk: data.slk,
          };
        }
      }
    } catch {
      // fall through to offline lookup
    }
  }

  try {
    const r = await findRoadNearGps(lat, lon, 0.5);
    if (r) return { road_id: r.road_id, road_name: r.road_name, slk: r.slk };
  } catch {
    // no offline data
  }
  return null;
}

function getPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('GPS not supported on this device'));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0,
    });
  });
}

/** True Left / True Right picker */
function SideToggle({
  value,
  onChange,
}: {
  value: SlkSide | null;
  onChange: (s: SlkSide) => void;
}) {
  const opts: { v: SlkSide; label: string; hint: string }[] = [
    { v: 'TL', label: 'True Left', hint: 'increasing SLK' },
    { v: 'TR', label: 'True Right', hint: 'decreasing SLK' },
  ];
  return (
    <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Side of road">
      {opts.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={value === o.v}
          onClick={() => onChange(o.v)}
          className={`py-2 rounded-lg border text-sm font-semibold touch-manipulation transition-colors ${
            value === o.v
              ? 'bg-amber-500 border-amber-400 text-gray-900'
              : 'bg-gray-800 border-gray-600 text-gray-300 hover:bg-gray-700'
          }`}
        >
          {o.label}
          <span className="block text-[10px] font-normal opacity-80">{o.hint}</span>
        </button>
      ))}
    </div>
  );
}

const inputBase =
  'px-3 py-2 rounded-lg bg-gray-700 border border-gray-600 text-white text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500';
const inputClass = `w-full ${inputBase}`;

export default function MarkSlkPage() {
  const confirm = useConfirm();
  const [state, setState] = useState<SlkMarksState>({
    title: '',
    includeMapLinks: true,
    side: 'TL',
    marks: [],
  });
  const [loaded, setLoaded] = useState(false);
  const [marking, setMarking] = useState(false);
  const [status, setStatus] = useState('');
  const [nextNote, setNextNote] = useState('');

  // Manual entry
  const [showManual, setShowManual] = useState(false);
  const [mRoadId, setMRoadId] = useState('');
  const [mRoadName, setMRoadName] = useState('');
  const [mSlk, setMSlk] = useState('');
  const [mNote, setMNote] = useState('');

  // Editing
  const [editId, setEditId] = useState<string | null>(null);
  const [eRoadId, setERoadId] = useState('');
  const [eRoadName, setERoadName] = useState('');
  const [eSlk, setESlk] = useState('');
  const [eNote, setENote] = useState('');
  const [eSide, setESide] = useState<SlkSide | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loads data that only exists in the browser (storage, database or network) once the page is showing
    setState(getSlkMarksState());
    setLoaded(true);
  }, []);

  const update = useCallback((fn: (s: SlkMarksState) => SlkMarksState) => {
    setState((prev) => {
      const next = fn(prev);
      saveSlkMarksState(next);
      return next;
    });
  }, []);

  // ── Mark from GPS ──────────────────────────────────────────────────────────
  const handleMarkHere = async () => {
    setMarking(true);
    setStatus('Getting GPS fix…');
    try {
      const pos = await getPosition();
      const { latitude, longitude, accuracy } = pos.coords;
      setStatus(`GPS ±${Math.round(accuracy)} m – finding road…`);
      const road = await lookupRoad(latitude, longitude);
      if (!road) {
        toastError(
          'No road found',
          'Could not find a road within 500 m. Enter the SLK manually instead.'
        );
        setShowManual(true);
        return;
      }
      const mark: SlkMark = {
        id: newMarkId(),
        road_id: road.road_id,
        road_name: road.road_name,
        slk: Math.round(road.slk * 1000) / 1000,
        side: state.side,
        lat: latitude,
        lon: longitude,
        note: nextNote.trim(),
        source: 'gps',
        created_at: new Date().toISOString(),
      };
      update((s) => ({ ...s, marks: [...s.marks, mark] }));
      setNextNote('');
      toastSuccess(
        `Marked SLK ${mark.slk.toFixed(2)} ${sideLabel(mark.side)}`,
        `${road.road_id} ${road.road_name}`
      );
    } catch (e: any) {
      if (e?.code === 1)
        toastError('GPS permission denied', 'Allow location access and try again.');
      else if (e?.code === 3)
        toastError('GPS timed out', 'Try again with a clearer view of the sky.');
      else toastError('Could not get GPS position', e?.message);
    } finally {
      setMarking(false);
      setStatus('');
    }
  };

  // ── Manual entry ───────────────────────────────────────────────────────────
  const handleAddManual = () => {
    const slk = parseFloat(mSlk);
    if (!mRoadId.trim() || isNaN(slk)) {
      toastError('Road ID and SLK are needed');
      return;
    }
    const mark: SlkMark = {
      id: newMarkId(),
      road_id: mRoadId.trim().toUpperCase(),
      road_name: mRoadName.trim(),
      slk,
      side: state.side,
      lat: null,
      lon: null,
      note: mNote.trim(),
      source: 'manual',
      created_at: new Date().toISOString(),
    };
    update((s) => ({ ...s, marks: [...s.marks, mark] }));
    // Keep road ID / name for the next one – usually the same road
    setMSlk('');
    setMNote('');
    toastSuccess(`Added SLK ${slk.toFixed(2)} ${sideLabel(state.side)}`);
  };

  // ── Edit / delete ──────────────────────────────────────────────────────────
  const startEdit = (m: SlkMark) => {
    setEditId(m.id);
    setERoadId(m.road_id);
    setERoadName(m.road_name);
    setESlk(String(m.slk));
    setENote(m.note);
    setESide(m.side);
  };

  const saveEdit = () => {
    const slk = parseFloat(eSlk);
    if (!eRoadId.trim() || isNaN(slk)) {
      toastError('Road ID and SLK are needed');
      return;
    }
    update((s) => ({
      ...s,
      marks: s.marks.map((m) =>
        m.id === editId
          ? {
              ...m,
              road_id: eRoadId.trim().toUpperCase(),
              road_name: eRoadName.trim(),
              slk,
              side: eSide,
              note: eNote.trim(),
            }
          : m
      ),
    }));
    setEditId(null);
  };

  const deleteMark = async (m: SlkMark) => {
    const ok = await confirm({
      title: 'Delete this mark?',
      message: `SLK ${m.slk.toFixed(2)} ${sideLabel(m.side)} on ${m.road_id}`,
      confirmLabel: 'Delete',
      variant: 'danger',
    });
    if (ok) update((s) => ({ ...s, marks: s.marks.filter((x) => x.id !== m.id) }));
  };

  const clearAll = async () => {
    const ok = await confirm({
      title: 'Clear all marks?',
      message: `This removes all ${state.marks.length} marks from this phone.`,
      confirmLabel: 'Clear all',
      variant: 'danger',
    });
    if (ok) update((s) => ({ ...s, marks: [] }));
  };

  // ── Sharing ────────────────────────────────────────────────────────────────
  const shareText = buildShareText(state);
  const subject = state.title.trim() ? `SLK marks – ${state.title.trim()}` : 'SLK marks';
  const hasMarks = state.marks.length > 0;

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: subject, text: shareText });
      } catch {
        // user cancelled
      }
    } else {
      await handleCopy();
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareText);
      toastSuccess('Copied', 'Paste it into any message or email.');
    } catch {
      toastInfo('Copy not available', 'Use Text or Email instead.');
    }
  };

  return (
    <MobilePage>
      <MobileNav title="Mark SLK" subtitle="Record SLKs and send them on" showBack backHref="/" />

      {/* Job / heading */}
      <section className="py-3 border-b border-gray-800">
        <label className="text-xs text-gray-400" htmlFor="slk-title">
          Job or description (goes at the top of the message)
        </label>
        <input
          id="slk-title"
          type="text"
          value={state.title}
          onChange={(e) => update((s) => ({ ...s, title: e.target.value }))}
          placeholder="e.g. Pothole repairs – Great Eastern Hwy"
          className={`${inputClass} mt-1`}
        />
      </section>

      {/* Mark here */}
      <section className="py-4 border-b border-gray-800 space-y-2">
        <SideToggle value={state.side} onChange={(v) => update((s) => ({ ...s, side: v }))} />
        <input
          type="text"
          value={nextNote}
          onChange={(e) => setNextNote(e.target.value)}
          placeholder="Note for this mark (optional) e.g. start of works"
          className={inputClass}
        />
        <button
          onClick={handleMarkHere}
          disabled={marking}
          className="w-full flex items-center justify-center gap-2 py-4 rounded-xl bg-cyan-600 text-white text-lg font-semibold hover:bg-cyan-700 active:bg-cyan-800 disabled:opacity-60 transition-colors touch-manipulation"
        >
          <MapPin className="w-6 h-6" />
          {marking ? 'Marking…' : 'Mark SLK here'}
        </button>
        {status && <p className="text-xs text-cyan-300 text-center">{status}</p>}

        <button
          onClick={() => setShowManual((v) => !v)}
          className="w-full flex items-center justify-center gap-1 py-2 text-sm text-gray-300 hover:text-white"
        >
          <Plus className="w-4 h-4" />
          {showManual ? 'Hide manual entry' : 'Enter an SLK by hand'}
        </button>

        {showManual && (
          <div className="p-3 rounded-lg bg-gray-800 space-y-2">
            <div className="flex gap-2">
              <input
                type="text"
                value={mRoadId}
                onChange={(e) => setMRoadId(e.target.value)}
                placeholder="Road ID (H005)"
                className={`${inputBase} w-28 shrink-0`}
              />
              <input
                type="text"
                value={mRoadName}
                onChange={(e) => setMRoadName(e.target.value)}
                placeholder="Road name (optional)"
                className={`${inputBase} flex-1 min-w-0`}
              />
            </div>
            <div className="flex gap-2">
              <input
                type="number"
                inputMode="decimal"
                step="0.01"
                value={mSlk}
                onChange={(e) => setMSlk(e.target.value)}
                placeholder="SLK"
                className={`${inputBase} w-28 shrink-0`}
              />
              <input
                type="text"
                value={mNote}
                onChange={(e) => setMNote(e.target.value)}
                placeholder="Note (optional)"
                className={`${inputBase} flex-1 min-w-0`}
              />
            </div>
            <button
              onClick={handleAddManual}
              className="w-full py-2 rounded-lg bg-gray-600 text-white text-sm font-medium hover:bg-gray-500"
            >
              Add to list ({sideLabel(state.side)})
            </button>
          </div>
        )}
      </section>

      {/* List */}
      <section className="py-3" aria-label="Recorded SLKs">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-sm font-semibold text-gray-200">
            Recorded SLKs {hasMarks && `(${state.marks.length})`}
          </h2>
          {hasMarks && (
            <button onClick={clearAll} className="text-xs text-red-400 hover:text-red-300">
              Clear all
            </button>
          )}
        </div>

        {loaded && !hasMarks && (
          <p className="text-center text-sm text-gray-500 py-8">
            No SLKs yet. Tap <span className="text-cyan-400">Mark SLK here</span> at each spot.
          </p>
        )}

        <ol className="space-y-2">
          {state.marks.map((m, i) =>
            editId === m.id ? (
              <li
                key={m.id}
                className="p-3 rounded-lg bg-gray-800 border border-cyan-700 space-y-2"
              >
                <SideToggle value={eSide} onChange={setESide} />
                <div className="flex gap-2">
                  <input
                    value={eRoadId}
                    onChange={(e) => setERoadId(e.target.value)}
                    placeholder="Road ID"
                    className={`${inputBase} w-28 shrink-0`}
                  />
                  <input
                    value={eRoadName}
                    onChange={(e) => setERoadName(e.target.value)}
                    placeholder="Road name"
                    className={`${inputBase} flex-1 min-w-0`}
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    value={eSlk}
                    onChange={(e) => setESlk(e.target.value)}
                    placeholder="SLK"
                    className={`${inputBase} w-28 shrink-0`}
                  />
                  <input
                    value={eNote}
                    onChange={(e) => setENote(e.target.value)}
                    placeholder="Note"
                    className={`${inputBase} flex-1 min-w-0`}
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={saveEdit}
                    className="flex-1 py-2 rounded-lg bg-cyan-600 text-white text-sm font-medium"
                  >
                    Save
                  </button>
                  <button
                    onClick={() => setEditId(null)}
                    className="flex-1 py-2 rounded-lg bg-gray-600 text-white text-sm"
                  >
                    Cancel
                  </button>
                </div>
              </li>
            ) : (
              <li key={m.id} className="p-3 rounded-lg bg-gray-800 flex gap-3">
                <span className="text-cyan-400 font-bold w-6 text-right">{i + 1}.</span>
                <div className="flex-1 min-w-0">
                  <div className="text-white font-semibold">
                    SLK {m.slk.toFixed(2)}
                    {m.side && (
                      <span className="ml-2 text-sm font-semibold text-amber-400">
                        {sideLabel(m.side)}
                      </span>
                    )}
                  </div>
                  <div className="text-sm text-gray-300 truncate">
                    {m.road_id} {m.road_name}
                  </div>
                  {m.note && <div className="text-sm text-amber-300">{m.note}</div>}
                  <div className="text-xs text-gray-500 mt-0.5">
                    {formatMarkTime(m.created_at)} · {m.source === 'gps' ? 'GPS' : 'Manual'}
                    {m.lat !== null && m.lon !== null && (
                      <>
                        {' · '}
                        <a
                          href={mapsLink(m.lat, m.lon)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-cyan-400 underline"
                        >
                          map
                        </a>
                      </>
                    )}
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  <button
                    onClick={() => startEdit(m)}
                    aria-label="Edit mark"
                    className="p-1.5 rounded bg-gray-700 text-gray-300 hover:text-white"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => deleteMark(m)}
                    aria-label="Delete mark"
                    className="p-1.5 rounded bg-gray-700 text-red-400 hover:text-red-300"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </li>
            )
          )}
        </ol>
      </section>

      {/* Send */}
      {hasMarks && (
        <section className="py-3 border-t border-gray-800 space-y-3" aria-label="Send SLKs">
          <label className="flex items-center gap-2 text-sm text-gray-300">
            <input
              type="checkbox"
              checked={state.includeMapLinks}
              onChange={(e) => update((s) => ({ ...s, includeMapLinks: e.target.checked }))}
              className="w-4 h-4 accent-cyan-500"
            />
            Include Google Maps links
          </label>

          <pre className="text-xs text-gray-300 bg-gray-800 rounded-lg p-3 whitespace-pre-wrap break-words max-h-48 overflow-y-auto">
            {shareText}
          </pre>

          <div className="grid grid-cols-2 gap-2">
            <a
              href={buildSmsUrl(shareText)}
              className="flex items-center justify-center gap-2 py-3 rounded-lg bg-green-700 text-white font-medium hover:bg-green-600"
            >
              <MessageSquare className="w-5 h-5" /> Text
            </a>
            <a
              href={buildEmailUrl(subject, shareText)}
              className="flex items-center justify-center gap-2 py-3 rounded-lg bg-blue-700 text-white font-medium hover:bg-blue-600"
            >
              <Mail className="w-5 h-5" /> Email
            </a>
            <button
              onClick={handleShare}
              className="flex items-center justify-center gap-2 py-3 rounded-lg bg-gray-700 text-white font-medium hover:bg-gray-600"
            >
              <Share2 className="w-5 h-5" /> Share…
            </button>
            <button
              onClick={handleCopy}
              className="flex items-center justify-center gap-2 py-3 rounded-lg bg-gray-700 text-white font-medium hover:bg-gray-600"
            >
              <Copy className="w-5 h-5" /> Copy
            </button>
          </div>
        </section>
      )}

      <div className="h-20" aria-hidden="true" />
    </MobilePage>
  );
}

/**
 * Mark SLK - storage and share-text helpers
 *
 * Keeps a simple list of recorded SLK points in localStorage so they survive
 * page reloads, and builds the plain-text message used for SMS / email / share.
 *
 * @module lib/slk-marks-storage
 */

/** TL = True Left (increasing SLK side), TR = True Right (decreasing SLK side) */
export type SlkSide = 'TL' | 'TR';

export interface SlkMark {
  id: string;
  road_id: string;
  road_name: string;
  slk: number;
  side: SlkSide | null;
  lat: number | null;
  lon: number | null;
  note: string;
  source: 'gps' | 'manual';
  created_at: string; // ISO timestamp
}

export interface SlkMarksState {
  title: string;
  includeMapLinks: boolean;
  /** Side chosen for the next mark – remembered between marks */
  side: SlkSide;
  marks: SlkMark[];
}

const STORAGE_KEY = 'tc-slk-marks';

const DEFAULT_STATE: SlkMarksState = {
  title: '',
  includeMapLinks: true,
  side: 'TL',
  marks: [],
};

export function getSlkMarksState(): SlkMarksState {
  if (typeof window === 'undefined') return { ...DEFAULT_STATE };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(raw) as Partial<SlkMarksState>;
    return {
      title: typeof parsed.title === 'string' ? parsed.title : '',
      includeMapLinks: parsed.includeMapLinks !== false,
      side: parsed.side === 'TR' ? 'TR' : 'TL',
      marks: Array.isArray(parsed.marks) ? parsed.marks.map(normaliseMark) : [],
    };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

/** Older saved marks stored a carriageway code instead of a side */
function normaliseMark(m: any): SlkMark {
  let side: SlkSide | null = m.side === 'TL' || m.side === 'TR' ? m.side : null;
  if (!side && typeof m.carriageway === 'string') {
    const c = m.carriageway.trim().toUpperCase();
    if (c === 'L') side = 'TL';
    if (c === 'R') side = 'TR';
  }
  const { carriageway: _old, ...rest } = m;
  return { ...rest, side } as SlkMark;
}

export function saveSlkMarksState(state: SlkMarksState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage full or unavailable - nothing useful we can do here
  }
}

export function newMarkId(): string {
  return `slk-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function sideLabel(side: SlkSide | null | undefined): string {
  if (side === 'TL') return 'True Left';
  if (side === 'TR') return 'True Right';
  return '';
}

export function formatMarkTime(iso: string): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return d.toLocaleString('en-AU', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

/** "13:14", or "10/12 13:14" when the date is needed */
export function formatShareTime(iso: string, withDate: boolean): string {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const time = d.toLocaleTimeString('en-AU', { hour: '2-digit', minute: '2-digit', hour12: false });
  if (!withDate) return time;
  const date = d.toLocaleDateString('en-AU', { day: '2-digit', month: '2-digit' });
  return `${date} ${time}`;
}

export function mapsLink(lat: number, lon: number): string {
  return `https://maps.google.com/?q=${lat.toFixed(6)},${lon.toFixed(6)}`;
}

/** One-line description of a mark, e.g. "H005 Great Eastern Hwy – SLK 123.45 True Left" */
export function describeMark(m: SlkMark): string {
  const road = [m.road_id, m.road_name].filter(Boolean).join(' ');
  const side = sideLabel(m.side);
  return `${road || 'Road ?'} – SLK ${m.slk.toFixed(2)}${side ? ` ${side}` : ''}`;
}

/** Build the message body sent by SMS, email or the share sheet. */
export function buildShareText(state: SlkMarksState, marks: SlkMark[] = state.marks): string {
  const today = new Date().toLocaleDateString('en-AU', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  const heading = state.title.trim() ? `${state.title.trim()} – SLK marks` : 'SLK marks';
  const lines: string[] = [`${heading} (${today})`, ''];

  // Show the date as well as the time only if the marks span more than one day
  const days = new Set(marks.map((m) => new Date(m.created_at).toDateString()));
  const showDate = days.size > 1;

  marks.forEach((m, i) => {
    const when = formatShareTime(m.created_at, showDate);
    lines.push(`${i + 1}. ${when ? `${when} – ` : ''}${describeMark(m)}`);
    if (m.note.trim()) lines.push(`   ${m.note.trim()}`);
    if (state.includeMapLinks && m.lat !== null && m.lon !== null) {
      lines.push(`   ${mapsLink(m.lat, m.lon)}`);
    }
  });

  return lines.join('\n');
}

export function buildSmsUrl(body: string): string {
  // "?&body=" works on both Android and iOS
  return `sms:?&body=${encodeURIComponent(body)}`;
}

export function buildEmailUrl(subject: string, body: string): string {
  return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

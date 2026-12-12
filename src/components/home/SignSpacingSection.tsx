'use client';

import { useState } from 'react';
import Link from 'next/link';
import { type SpacingSource } from '@/lib/sign-spacing';
import { SIGN_SPACING_NOTE, signSpacingApproaches, type SpacingRow } from '@/lib/report-sections';

interface SignSpacingSectionProps {
  /** Posted speed on the approach from the start (traffic travelling True Left) */
  approachStart?: string | null;
  /** Posted speed on the approach from the end (traffic travelling True Right) */
  approachEnd?: string | null;
  defaultExpanded?: boolean;
}

function Source({ source }: { source: SpacingSource }) {
  return (
    <Link
      href={`/library/viewer/${source.docId}/${source.page}`}
      className="text-xs text-cyan-400 underline whitespace-nowrap"
    >
      {source.label}
    </Link>
  );
}

function Row({
  label,
  value,
  note,
  source,
}: {
  label: string;
  value: string;
  note?: string;
  source: SpacingSource;
}) {
  return (
    <div className="py-2 border-b border-gray-700 last:border-0">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-gray-300 text-sm">{label}</span>
        <span className="text-white font-semibold text-sm whitespace-nowrap">{value}</span>
      </div>
      <div className="flex items-baseline justify-between gap-2 mt-0.5">
        <span className="text-xs text-gray-400">{note}</span>
        <Source source={source} />
      </div>
    </div>
  );
}

function ApproachSpacing({ heading, rows }: { heading: string; rows: SpacingRow[] }) {
  return (
    <div className="mb-4 last:mb-0">
      <h4 className="text-xs font-semibold uppercase text-gray-400 mb-1">{heading}</h4>
      {rows.map((r) => (
        <Row key={r.label} label={r.label} value={r.value} note={r.note} source={r.source} />
      ))}
    </div>
  );
}

export function SignSpacingSection({
  approachStart,
  approachEnd,
  defaultExpanded = false,
}: SignSpacingSectionProps) {
  const [open, setOpen] = useState(defaultExpanded);
  // Same rows as the report (src/lib/report-sections.ts)
  const approaches = signSpacingApproaches(approachStart, approachEnd);

  return (
    <div className="bg-gray-800 rounded-lg">
      <button
        onClick={() => setOpen(!open)}
        className="w-full p-4 flex items-center justify-between text-left"
      >
        <h3 className="text-sm font-semibold text-blue-400">📏 Sign Spacing</h3>
        <span className="text-gray-400 text-lg">{open ? '−' : '+'}</span>
      </button>
      {open && (
        <div className="px-4 pb-4">
          {approaches.length === 0 ? (
            <p className="text-sm text-gray-400">
              The posted speed isn&apos;t known for this site, so distances can&apos;t be worked
              out.
            </p>
          ) : (
            approaches.map((a) => (
              <ApproachSpacing key={a.heading} heading={a.heading} rows={a.rows} />
            ))
          )}
          <p className="text-xs text-gray-500 mt-3">{SIGN_SPACING_NOTE} Tap a table to check it.</p>
        </div>
      )}
    </div>
  );
}

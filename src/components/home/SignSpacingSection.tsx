'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  SOURCES,
  type SpacingSource,
  parseSpeed,
  siteSpacing,
  reduceSpeedSignNeeded,
  controlPointWarningSpacing,
} from '@/lib/sign-spacing';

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

function ApproachSpacing({ speed, heading }: { speed: number; heading: string }) {
  const s = siteSpacing(speed);
  const tcSpeed = Math.min(speed, 60);
  return (
    <div className="mb-4 last:mb-0">
      <h4 className="text-xs font-semibold uppercase text-gray-400 mb-1">{heading}</h4>

      <Row
        label="Advance warning signs"
        value={`${s.advanceSign} m apart`}
        note={`First sign ${s.advanceSign} m from the hazard; a single sign goes at ${s.advanceSign * 2} m`}
        source={SOURCES.table22}
      />

      {s.speedLimitSigns.map((r) => {
        const steps = [
          r.l1 ? `80 zone ${r.l1} m` : null,
          r.l2 ? `60 zone ${r.l2} m` : null,
          `${r.worksSpeed} sign ${r.l3} m before the hazard`,
        ].filter(Boolean);
        return (
          <Row
            key={r.worksSpeed}
            label={`Speed limit ${speed} → ${r.worksSpeed}`}
            value={`${r.l3} m`}
            note={steps.join(', then ')}
            source={SOURCES.table6}
          />
        );
      })}

      {s.speedLimitSigns.some((r) => reduceSpeedSignNeeded(speed, r.worksSpeed)) && (
        <Row
          label="REDUCE SPEED sign"
          value={`${s.reduceSpeed} m`}
          note={`Before the lowest speed zone, when reducing by 30 km/h or more`}
          source={SOURCES.table4}
        />
      )}

      <Row
        label="Traffic control: PREPARE TO STOP"
        value={`${controlPointWarningSpacing(tcSpeed)} m`}
        note={`With the Traffic Controller sign, before STOP HERE${speed > 60 ? ' (at the 60 km/h required past a TC)' : ''}`}
        source={SOURCES.table10}
      />

      <Row
        label="End of queue: PREPARE TO STOP"
        value={`${s.endOfQueue} m`}
        note="Before the end of the queue (over 70 km/h, or short sight distance)"
        source={SOURCES.table12}
      />
    </div>
  );
}

export function SignSpacingSection({
  approachStart,
  approachEnd,
  defaultExpanded = false,
}: SignSpacingSectionProps) {
  const [open, setOpen] = useState(defaultExpanded);
  const left = parseSpeed(approachStart);
  const right = parseSpeed(approachEnd);
  const approaches =
    left && right && left !== right
      ? [
          { speed: left, heading: `True Left approach – ${left} km/h` },
          { speed: right, heading: `True Right approach – ${right} km/h` },
        ]
      : left || right
        ? [{ speed: (left || right)!, heading: `Approach speed – ${left || right} km/h` }]
        : [];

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
              <ApproachSpacing key={a.heading} speed={a.speed} heading={a.heading} />
            ))
          )}
          <p className="text-xs text-gray-500 mt-3">
            Minimum distances for a typical site, from the posted speed. The TGS/TMP for the job
            takes precedence, and a risk assessment may change them. Within 200 m after a speed
            change, use the higher speed (AGTTM Part 3 Figure 2.2). Tap a table to check it.
          </p>
        </div>
      )}
    </div>
  );
}

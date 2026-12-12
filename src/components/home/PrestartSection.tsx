'use client';

/**
 * Pre-start plan card: before leaving the depot, what drawing, signs and problems to expect
 * at this work zone. Static, daytime work with PTCDs on main roads, BWTM crew.
 * Logic in src/lib/prestart.ts.
 */

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import type { CrossRoad, TrafficData, WorkZoneResult } from '@/types/shared';
import type { TrafficCountRecord } from '@/lib/traffic-counter-storage';
import { describeCountSite } from '@/lib/count-site';
import {
  buildPrestartPlan,
  CREW_POSITIONS,
  LANE_SITUATIONS,
  loadOut,
  type CrewPosition,
  type FrameSpec,
  type LaneSituation,
  type TgsEntry,
} from '@/lib/prestart';

interface PrestartSectionProps {
  result: WorkZoneResult;
  traffic: TrafficData | null;
  userTrafficOverride: TrafficCountRecord | null;
  crossRoads: CrossRoad[];
  corridorIntersections: CrossRoad[];
}

/** TMP page → library viewer link (part 1 = pages 1–260, part 2 = 261–394) */
function tmpPageUrl(page: number): string {
  return page <= 260
    ? `/library/viewer/mrwa-tmp-wheatbelt-0922-part1/${page}`
    : `/library/viewer/mrwa-tmp-wheatbelt-0922-part2/${page - 260}`;
}

function speedNumber(text: string | undefined): number | null {
  const m = String(text || '').match(/(\d{2,3})/);
  return m ? Number(m[1]) : null;
}

const STORE_KEY = 'prestart_settings';

export function PrestartSection({
  result,
  traffic,
  userTrafficOverride,
  crossRoads,
  corridorIntersections,
}: PrestartSectionProps) {
  const [open, setOpen] = useState(false);
  const [crewPosition, setCrewPosition] = useState<CrewPosition>('within-1.2');
  const [laneSituation, setLaneSituation] = useState<LaneSituation>('normal');
  const [tcSpacingM, setTcSpacingM] = useState(100);
  const [index, setIndex] = useState<{ category: string; entries: TgsEntry[] }[] | null>(null);
  const [frames, setFrames] = useState<Record<string, { approachFrames: FrameSpec[] }>>({});

  // Remember the last choices on this phone
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restores settings saved on this phone
      if (saved?.crewPosition) setCrewPosition(saved.crewPosition);
      if (saved?.laneSituation) setLaneSituation(saved.laneSituation);
      if (saved?.tcSpacingM) setTcSpacingM(saved.tcSpacingM);
    } catch {
      // no saved settings
    }
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({ crewPosition, laneSituation, tcSpacingM }));
    } catch {
      // storage unavailable
    }
  }, [crewPosition, laneSituation, tcSpacingM]);

  // TMP drawing register and RF-046/047 frames (only when the card is opened)
  useEffect(() => {
    if (!open || index) return;
    fetch('/library/mrwa/tmp/tgs-index.json')
      .then((r) => r.json())
      .then(setIndex)
      .catch(() => setIndex([]));
    fetch('/library/tgs-data/MMS_Frame_Layouts.json')
      .then((r) => r.json())
      .then((d) => setFrames(d.frameLayouts || {}))
      .catch(() => setFrames({}));
  }, [open, index]);

  const posted = speedNumber(result.speed_zones?.work_zone_start);
  const lanes = result.pavement?.lanes ?? null;
  const vphBothDir = userTrafficOverride?.vph_combined ?? traffic?.peak_hour_volume ?? null;
  const heavyPct = userTrafficOverride?.heavy_percentage ?? traffic?.heavy_vehicle_percent ?? null;
  const countSite = userTrafficOverride ? null : describeCountSite(traffic);

  const toSite = (roads: CrossRoad[]) =>
    roads
      .filter((r) => r.name.toLowerCase() !== result.road_name.toLowerCase())
      .map((r) => ({
        name: r.name,
        slk: r.intersectionSlk ?? result.work_zone.start_slk + parseFloat(r.distance),
        roadType: r.roadType,
        crashes: r.crashes,
      }));

  const plan = useMemo(
    () =>
      index
        ? buildPrestartPlan(
            {
              postedSpeed: posted,
              lanes,
              crewPosition,
              laneSituation,
              tcSpacingM,
              workAreaM: 50,
              vphBothDir,
              heavyPct,
              intersectionsInSite: toSite(crossRoads),
              intersectionsInCorridor: toSite(corridorIntersections),
              countWarnings: countSite?.warnings || [],
            },
            index
          )
        : null,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- toSite only reads the listed values
    [
      index,
      posted,
      lanes,
      crewPosition,
      laneSituation,
      tcSpacingM,
      vphBothDir,
      heavyPct,
      crossRoads,
      corridorIntersections,
      countSite,
    ]
  );

  const withFrames = plan?.drawings.find((d) => frames[d.id]?.approachFrames);
  const loadList = withFrames
    ? loadOut(
        frames[withFrames.id].approachFrames,
        posted,
        withFrames.id,
        posted ? String(posted) : 'Posted'
      )
    : null;

  const select = 'w-full bg-gray-900 border border-gray-700 rounded px-2 py-2 text-sm text-white';

  return (
    <div className="bg-gray-800 rounded-lg" data-testid="prestart-section">
      <button
        onClick={() => setOpen(!open)}
        className="w-full p-4 flex items-center justify-between text-left"
      >
        <h3 className="text-sm font-semibold text-emerald-400">
          🧰 Pre-start plan (before leaving the depot)
        </h3>
        <span className="text-gray-400 text-lg">{open ? '−' : '+'}</span>
      </button>
      {open && (
        <div className="px-4 pb-4 space-y-4 text-sm">
          <p className="text-xs text-gray-400">
            Static day work, PTCDs, BWTM crew.{' '}
            {posted ? `Posted ${posted} km/h` : 'Posted speed unknown'}
            {lanes ? ` · ${lanes} lanes` : ''}.
          </p>

          <div className="space-y-2">
            <label className="block text-xs text-gray-400">
              Where will the crew work?
              <select
                className={select}
                value={crewPosition}
                onChange={(e) => setCrewPosition(e.target.value as CrewPosition)}
              >
                {CREW_POSITIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs text-gray-400">
              Lanes
              <select
                className={select}
                value={laneSituation}
                onChange={(e) => setLaneSituation(e.target.value as LaneSituation)}
              >
                {LANE_SITUATIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs text-gray-400">
              Distance between TCs (m)
              <input
                type="number"
                inputMode="numeric"
                className={select}
                value={tcSpacingM}
                min={20}
                step={10}
                onChange={(e) => setTcSpacingM(Math.max(20, Number(e.target.value) || 100))}
              />
            </label>
          </div>

          {!plan && <p className="text-gray-400">Loading the TMP drawings…</p>}

          {plan && (
            <>
              <div>
                <p className="text-gray-400 text-xs">Worksite speed</p>
                <p className="text-lg font-semibold text-white">{plan.worksiteSpeed}</p>
              </div>

              <div>
                <p className="text-gray-400 text-xs mb-1">
                  Possible drawings (Wheatbelt TMP Rev 7)
                </p>
                {plan.drawings.length === 0 && (
                  <p className="text-amber-400">
                    No drawing in the TMP fits – this needs a site-specific TGS.
                  </p>
                )}
                <ul className="space-y-1">
                  {plan.drawings.map((d) => (
                    <li key={d.id}>
                      <Link href={tmpPageUrl(d.page)} className="text-cyan-400 underline">
                        {d.id}
                      </Link>{' '}
                      <span className="text-gray-200">{d.title}</span>
                      <span className="text-gray-500 text-xs"> · {d.implementation}</span>
                    </li>
                  ))}
                </ul>
                {plan.drawingNote && (
                  <p className="text-xs text-gray-400 mt-1">{plan.drawingNote}</p>
                )}
              </div>

              {plan.checks.length > 0 && (
                <div>
                  <p className="text-gray-400 text-xs mb-1">
                    Checks{' '}
                    {userTrafficOverride
                      ? '(your on-site count)'
                      : countSite
                        ? `(count: ${countSite.text})`
                        : ''}
                  </p>
                  <ul className="space-y-1">
                    {plan.checks.map((c) => (
                      <li key={c.text} className={c.ok ? 'text-green-400' : 'text-red-400'}>
                        {c.ok ? '✅' : '❌'} {c.text}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {plan.prepareFor.length > 0 && (
                <div>
                  <p className="text-gray-400 text-xs mb-1">Be prepared for</p>
                  <ul className="space-y-1">
                    {plan.prepareFor.map((p) => (
                      <li key={p} className="text-amber-300">
                        ⚠️ {p}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {loadList && withFrames && (
                <div>
                  <p className="text-gray-400 text-xs mb-1">
                    Load-out for {withFrames.id}, both approaches (plus cones, bollards and taper
                    devices per the drawing)
                  </p>
                  <ul className="grid grid-cols-1 gap-0.5">
                    {loadList.map((l) => (
                      <li
                        key={l.item}
                        className="flex justify-between border-b border-gray-700/60 py-0.5"
                      >
                        <span className="text-gray-200">{l.item}</span>
                        <span className="text-white font-mono whitespace-nowrap shrink-0 pl-2">
                          × {l.count}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <p className="text-gray-400 text-xs mb-1">
                  Check on Google Maps (driveways, barriers, sight lines)
                </p>
                <div className="flex flex-wrap gap-2">
                  {[
                    ['TC start', result.tc_positions?.start],
                    ['Work zone', result.work_zone?.start],
                    ['TC end', result.tc_positions?.end],
                  ].map(([label, pos]) =>
                    pos && typeof pos === 'object' ? (
                      <a
                        key={label as string}
                        href={`https://www.google.com/maps?q=${(pos as { lat: number }).lat},${(pos as { lon: number }).lon}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs bg-gray-700 hover:bg-gray-600 rounded px-2 py-1 text-cyan-300"
                      >
                        📍 {label as string}
                      </a>
                    ) : null
                  )}
                </div>
              </div>

              <p className="text-[11px] text-gray-500">
                A planning aid from the TMP and Main Roads data – the approved TGS and the site on
                the day decide.
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}

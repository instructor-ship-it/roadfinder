'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { findRoadNearGps, getRoadInfoById } from '@/lib/offline-db';
import {
  AfterCareJob,
  AfterCareSign,
  SignCategory,
  SignDirection,
  RetrievalType,
  createAfterCareJob,
  getAfterCarePresets,
  formatAusDate,
  toIsoDate,
  getDefaultScheduledDate,
  generateId,
} from '@/lib/aftercare';
import { fetchGpsFromSlk } from './gps';

interface AddJobViewProps {
  onBack: () => void;
  onSave: (job: AfterCareJob) => void;
}

export function AddJobView({ onBack, onSave }: AddJobViewProps) {
  // Form state
  const [roadId, setRoadId] = useState('');
  const [roadName, setRoadName] = useState('');
  const [isLookingUpRoad, setIsLookingUpRoad] = useState(false);
  const [notes, setNotes] = useState('');
  const [signs, setSigns] = useState<AfterCareSign[]>([]);
  const [workAreaSlkStart, setWorkAreaSlkStart] = useState<string>('');
  const [workAreaSlkEnd, setWorkAreaSlkEnd] = useState<string>('');

  // Sign entry state
  const [signSlk, setSignSlk] = useState('');
  const [signCategory, setSignCategory] = useState<SignCategory>('surface');
  const [signType, setSignType] = useState('');
  const [signDescription, setSignDescription] = useState('');
  const [signDirection, setSignDirection] = useState<SignDirection>('True Left');
  const [bothSides, setBothSides] = useState(false);
  const [signPlacedTime, setSignPlacedTime] = useState<string>(() => {
    const now = new Date();
    return `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;
  });
  // Per-sign retrieval type (not job-level)
  const [signRetrievalType, setSignRetrievalType] = useState<RetrievalType>('standard');
  const [signRetrievalDate, setSignRetrievalDate] = useState(getDefaultScheduledDate());

  // Captured GPS state
  const [capturedGps, setCapturedGps] = useState<{ lat: number; lon: number } | null>(null);
  const [capturedRoadId, setCapturedRoadId] = useState<string | null>(null);
  const [isCapturingGps, setIsCapturingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  // Get presets
  const presets = getAfterCarePresets();
  const currentPresets = presets[signCategory] || [];

  // Lookup road name when road_id changes
  useEffect(() => {
    const lookupRoadName = async () => {
      if (roadId.length >= 2) {
        setIsLookingUpRoad(true);
        const roadInfo = await getRoadInfoById(roadId);
        if (roadInfo) {
          setRoadName(roadInfo.road_name);
        } else {
          setRoadName('');
        }
        setIsLookingUpRoad(false);
      } else {
        setRoadName('');
      }
    };

    const timeoutId = setTimeout(lookupRoadName, 300); // Debounce
    return () => clearTimeout(timeoutId);
  }, [roadId]);

  // Handle road ID change
  const handleRoadIdChange = (value: string) => {
    setRoadId(value.toUpperCase());
  };

  // Capture current location via GPS
  const handleCaptureLocation = async () => {
    setIsCapturingGps(true);
    setGpsError(null);

    try {
      // Get GPS position
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 0,
        });
      });

      const { latitude, longitude } = position.coords;
      setCapturedGps({ lat: latitude, lon: longitude });

      // Try to find road and SLK from GPS
      try {
        const roadInfo = await findRoadNearGps(latitude, longitude, 0.5);
        if (roadInfo) {
          setSignSlk(roadInfo.slk.toFixed(2));
          setCapturedRoadId(roadInfo.road_id);
          // Auto-fill road ID and road name if not already set
          if (!roadId) {
            setRoadId(roadInfo.road_id);
          }
          if (!roadName && roadInfo.road_name) {
            setRoadName(roadInfo.road_name);
          }
        } else {
          setGpsError('Could not find a nearby road. SLK will need to be entered manually.');
        }
      } catch (e) {
        setGpsError('Could not determine road from GPS location.');
      }
    } catch (e: any) {
      if (e.code === 1) {
        setGpsError('GPS permission denied. Please enable location access.');
      } else if (e.code === 2) {
        setGpsError('GPS position unavailable. Check your device location settings.');
      } else if (e.code === 3) {
        setGpsError('GPS timeout. Try again in an area with better signal.');
      } else {
        setGpsError('Failed to get GPS position.');
      }
    } finally {
      setIsCapturingGps(false);
    }
  };

  // Add sign to list
  const handleAddSign = () => {
    if (!signSlk || !signType) {
      alert('Please enter SLK and sign type');
      return;
    }

    const slk = parseFloat(signSlk);
    if (isNaN(slk)) {
      alert('Invalid SLK value');
      return;
    }

    // Use captured GPS if available
    const useCapturedGps = capturedGps !== null;

    // Base sign properties with retrieval_type
    const baseSign = {
      slk,
      lat: useCapturedGps ? capturedGps!.lat : null,
      lon: useCapturedGps ? capturedGps!.lon : null,
      category: signCategory,
      sign_type: signType,
      description: signDescription,
      placed_date: toIsoDate(new Date()),
      placed_time: signPlacedTime,
      retrieval_type: signRetrievalType,
      retrieval_date: signRetrievalType === 'scheduled' ? signRetrievalDate : undefined,
      status: 'placed' as const,
      status_manually_set: false,
      notes: '',
    };

    if (bothSides) {
      // Add two signs
      const sign1: AfterCareSign = {
        id: generateId(),
        ...baseSign,
        direction: 'True Left',
      };
      const sign2: AfterCareSign = {
        ...sign1,
        id: generateId(),
        direction: 'True Right',
      };
      setSigns([...signs, sign1, sign2]);
    } else {
      const newSign: AfterCareSign = {
        id: generateId(),
        ...baseSign,
        direction: signDirection,
      };
      setSigns([...signs, newSign]);
    }

    // Reset sign form (keep SLK for quick entry)
    setSignType('');
    setSignDescription('');
    // Clear captured GPS after use
    setCapturedGps(null);
    setCapturedRoadId(null);
    // setSignSlk(''); // Keep SLK for quick multi-sign entry
  };

  // Remove sign
  const handleRemoveSign = (signId: string) => {
    setSigns(signs.filter((s) => s.id !== signId));
  };

  // Save job
  const handleSave = async () => {
    if (!roadId) {
      alert('Please enter a Road ID');
      return;
    }

    if (signs.length === 0) {
      alert('Please add at least one sign');
      return;
    }

    // Fetch GPS coordinates for signs that don't have them
    const finalRoadId = roadId.toUpperCase();
    const signsWithCoords = await Promise.all(
      signs.map(async (sign) => {
        if (sign.lat === null || sign.lon === null) {
          const coords = await fetchGpsFromSlk(finalRoadId, sign.slk);
          if (coords) {
            return { ...sign, lat: coords.lat, lon: coords.lon };
          }
        }
        return sign;
      })
    );

    // Auto-generate job name: Road ID, SLK range, date time
    const slks = signs.map((s) => s.slk);
    const minSlk = Math.min(...slks);
    const maxSlk = Math.max(...slks);
    const now = new Date();
    const dateStr = formatAusDate(now);
    const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;

    let autoJobName: string;
    if (minSlk === maxSlk) {
      // Single sign
      autoJobName = `${finalRoadId}, ${minSlk.toFixed(2)}, ${dateStr} ${timeStr}`;
    } else {
      // Multiple signs
      autoJobName = `${finalRoadId}, ${minSlk.toFixed(2)} - ${maxSlk.toFixed(2)}, ${dateStr} ${timeStr}`;
    }

    const job = createAfterCareJob({
      job_name: autoJobName,
      road_id: finalRoadId,
      road_name: roadName,
      notes,
      work_area_slk_start: workAreaSlkStart ? parseFloat(workAreaSlkStart) : undefined,
      work_area_slk_end: workAreaSlkEnd ? parseFloat(workAreaSlkEnd) : undefined,
      signs: signsWithCoords,
    });

    onSave(job);
  };

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <button onClick={onBack} className="text-blue-400 text-sm">
          ← Back
        </button>
        <h2 className="text-lg font-bold text-cyan-400">➕ New AfterCare Job</h2>
        <div className="w-16"></div>
      </div>

      {/* Job Details */}
      <div className="bg-gray-800 rounded-lg p-4 mb-4">
        <h3 className="text-sm font-semibold text-gray-400 mb-3">Job Details</h3>

        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs text-gray-500">Road ID</label>
              <Input
                value={roadId}
                onChange={(e) => handleRoadIdChange(e.target.value)}
                placeholder="M031"
                className="bg-gray-700 border-gray-600 text-white font-mono"
              />
            </div>
            <div>
              <label className="text-xs text-gray-500">
                Road Name <span className="text-gray-600">(auto)</span>
              </label>
              <Input
                value={isLookingUpRoad ? 'Looking up...' : roadName}
                readOnly
                placeholder="—"
                className="bg-gray-800 border-gray-600 text-gray-400 cursor-not-allowed"
              />
            </div>
          </div>

          {/* Capture Current Road Button */}
          <Button
            onClick={handleCaptureLocation}
            disabled={isCapturingGps}
            className="w-full bg-purple-700 hover:bg-purple-600 text-sm"
          >
            {isCapturingGps ? '📍 Capturing...' : '📍 Capture Current Road'}
          </Button>
          {gpsError && <p className="text-xs text-red-400">{gpsError}</p>}
          {capturedRoadId && (
            <p className="text-xs text-green-400">✓ Road detected: {capturedRoadId}</p>
          )}

          {/* Work Area SLK Range */}
          <div>
            <label className="text-xs text-gray-500 mb-1 block">Work Area (optional)</label>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <Input
                  value={workAreaSlkStart}
                  onChange={(e) => setWorkAreaSlkStart(e.target.value)}
                  placeholder="Start SLK"
                  className="bg-gray-700 border-gray-600 text-white font-mono text-sm"
                />
              </div>
              <div>
                <Input
                  value={workAreaSlkEnd}
                  onChange={(e) => setWorkAreaSlkEnd(e.target.value)}
                  placeholder="End SLK"
                  className="bg-gray-700 border-gray-600 text-white font-mono text-sm"
                />
              </div>
            </div>
            <p className="text-xs text-gray-600 mt-1">e.g., 64.00 - 67.50</p>
          </div>

          <div>
            <label className="text-xs text-gray-500">Notes</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Client, contact, special instructions..."
              className="w-full bg-gray-700 border border-gray-600 rounded-md p-2 text-white text-sm resize-none"
              rows={2}
            />
          </div>
        </div>
      </div>

      {/* Add Signs */}
      <div className="bg-gray-800 rounded-lg p-4 mb-4">
        <h3 className="text-sm font-semibold text-gray-400 mb-3">Add Signs</h3>

        <div className="space-y-3">
          <div>
            <label className="text-xs text-gray-500">SLK</label>
            <div className="flex gap-2">
              <Input
                value={signSlk}
                onChange={(e) => setSignSlk(e.target.value)}
                placeholder="64.50"
                className="bg-gray-700 border-gray-600 text-white font-mono flex-1"
              />
              <Button
                onClick={handleCaptureLocation}
                disabled={isCapturingGps}
                className="bg-blue-700 hover:bg-blue-600 text-xs px-3"
                title="Capture current location via GPS"
              >
                {isCapturingGps ? '📍...' : '📍 GPS'}
              </Button>
            </div>
            {/* GPS Status */}
            {capturedGps && (
              <p className="text-xs text-green-400 mt-1">
                ✓ GPS captured: {capturedGps.lat.toFixed(5)}, {capturedGps.lon.toFixed(5)}
                {capturedRoadId && <span className="text-gray-500"> ({capturedRoadId})</span>}
              </p>
            )}
            {gpsError && <p className="text-xs text-red-400 mt-1">{gpsError}</p>}
          </div>

          <div>
            <label className="text-xs text-gray-500">Category</label>
            <select
              value={signCategory}
              onChange={(e) => {
                setSignCategory(e.target.value as SignCategory);
                setSignType('');
              }}
              className="w-full bg-gray-700 border border-gray-600 rounded-md p-2 text-white"
            >
              <option value="surface">Surface</option>
              <option value="speed">Speed</option>
              <option value="hazard">Hazard</option>
            </select>
          </div>

          <div>
            <label className="text-xs text-gray-500">Sign Type</label>
            <select
              value={signType}
              onChange={(e) => setSignType(e.target.value)}
              className="w-full bg-gray-700 border border-gray-600 rounded-md p-2 text-white"
            >
              <option value="">Select...</option>
              {currentPresets.map((preset) => (
                <option key={preset} value={preset}>
                  {preset}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-xs text-gray-500">Description (optional)</label>
            <Input
              value={signDescription}
              onChange={(e) => setSignDescription(e.target.value)}
              placeholder="e.g., Chip seal - loose stones"
              className="bg-gray-700 border-gray-600 text-white"
            />
          </div>

          {/* Time Placed */}
          <div>
            <label className="text-xs text-gray-500">Time Placed</label>
            <div className="flex gap-2 items-center">
              <Input
                type="time"
                value={signPlacedTime}
                onChange={(e) => setSignPlacedTime(e.target.value)}
                className="bg-gray-700 border-gray-600 text-white flex-1"
              />
              <Button
                onClick={() => {
                  const now = new Date();
                  setSignPlacedTime(
                    `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`
                  );
                }}
                size="sm"
                className="bg-purple-700 hover:bg-purple-600 text-xs"
              >
                Now
              </Button>
            </div>
          </div>

          <div>
            <label className="text-xs text-gray-500 mb-2 block">Side of Road</label>
            {!bothSides && (
              <div className="flex gap-2 mb-2">
                <button
                  onClick={() => setSignDirection('True Left')}
                  className={`flex-1 p-2 rounded border text-sm ${signDirection === 'True Left' ? 'bg-blue-800 border-blue-600' : 'bg-gray-700 border-gray-600'}`}
                >
                  True Left (↑)
                </button>
                <button
                  onClick={() => setSignDirection('True Right')}
                  className={`flex-1 p-2 rounded border text-sm ${signDirection === 'True Right' ? 'bg-yellow-800 border-yellow-600' : 'bg-gray-700 border-gray-600'}`}
                >
                  True Right (↓)
                </button>
              </div>
            )}
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={bothSides}
                onChange={(e) => setBothSides(e.target.checked)}
                className="rounded"
              />
              Add same sign to both sides
            </label>
          </div>

          {/* Retrieval Type for this sign */}
          <div className="border-t border-gray-600 pt-3">
            <label className="text-xs text-gray-500 mb-2 block">Retrieval Type</label>
            <div className="grid grid-cols-3 gap-1 text-xs">
              <button
                onClick={() => setSignRetrievalType('standard')}
                className={`p-2 rounded border ${signRetrievalType === 'standard' ? 'bg-cyan-800 border-cyan-600' : 'bg-gray-700 border-gray-600'}`}
              >
                Standard (2 days)
              </button>
              <button
                onClick={() => setSignRetrievalType('scheduled')}
                className={`p-2 rounded border ${signRetrievalType === 'scheduled' ? 'bg-cyan-800 border-cyan-600' : 'bg-gray-700 border-gray-600'}`}
              >
                Scheduled
              </button>
              <button
                onClick={() => setSignRetrievalType('tba')}
                className={`p-2 rounded border ${signRetrievalType === 'tba' ? 'bg-gray-600 border-gray-500' : 'bg-gray-700 border-gray-600'}`}
              >
                TBA
              </button>
              <button
                onClick={() => setSignRetrievalType('maintain-daily')}
                className={`p-2 rounded border ${signRetrievalType === 'maintain-daily' ? 'bg-yellow-800 border-yellow-600' : 'bg-gray-700 border-gray-600'}`}
              >
                Daily
              </button>
              <button
                onClick={() => setSignRetrievalType('maintain-weekly')}
                className={`p-2 rounded border ${signRetrievalType === 'maintain-weekly' ? 'bg-yellow-800 border-yellow-600' : 'bg-gray-700 border-gray-600'}`}
              >
                Weekly
              </button>
              <button
                onClick={() => setSignRetrievalType('maintain-monthly')}
                className={`p-2 rounded border ${signRetrievalType === 'maintain-monthly' ? 'bg-yellow-800 border-yellow-600' : 'bg-gray-700 border-gray-600'}`}
              >
                Monthly
              </button>
            </div>
            {signRetrievalType === 'scheduled' && (
              <Input
                type="date"
                value={signRetrievalDate}
                onChange={(e) => setSignRetrievalDate(e.target.value)}
                className="bg-gray-700 border-gray-600 text-white mt-2 text-sm"
              />
            )}
          </div>

          <Button onClick={handleAddSign} className="w-full bg-green-700 hover:bg-green-600">
            ✓ Add Sign
          </Button>
        </div>
      </div>

      {/* Signs List */}
      {signs.length > 0 && (
        <div className="bg-gray-800 rounded-lg p-4 mb-4">
          <h3 className="text-sm font-semibold text-gray-400 mb-3">Signs ({signs.length})</h3>

          <div className="space-y-2 max-h-60 overflow-y-auto">
            {signs.map((sign) => (
              <div
                key={sign.id}
                className="flex items-center justify-between bg-gray-700 rounded p-2 text-sm"
              >
                <div>
                  <div className="flex items-center gap-2">
                    {/* Status Dot - green for new signs */}
                    <span
                      className={`w-2 h-2 rounded-full ${
                        sign.retrieval_type === 'tba'
                          ? 'bg-gray-400'
                          : sign.retrieval_type.startsWith('maintain')
                            ? 'bg-yellow-500'
                            : 'bg-green-500'
                      }`}
                      title={
                        sign.retrieval_type === 'tba'
                          ? 'TBA'
                          : sign.retrieval_type.startsWith('maintain')
                            ? 'Maintenance'
                            : 'Active'
                      }
                    ></span>
                    <span className="font-mono text-cyan-400">SLK {sign.slk.toFixed(2)}</span>
                    <span className="text-gray-400 mx-1">|</span>
                    <span className="text-white">{sign.sign_type}</span>
                    <span className="text-gray-500 text-xs">
                      ({sign.direction === 'True Left' ? 'TL' : 'TR'})
                    </span>
                  </div>
                  {sign.description && (
                    <span className="text-gray-500 text-xs block mt-1">{sign.description}</span>
                  )}
                </div>
                <button
                  onClick={() => handleRemoveSign(sign.id)}
                  className="text-red-400 hover:text-red-300 px-2"
                >
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Save Button */}
      <Button onClick={handleSave} className="w-full bg-cyan-700 hover:bg-cyan-600 h-12 text-base">
        💾 Save Job
      </Button>
    </div>
  );
}

// ============================================
// EDIT JOB VIEW
// ============================================

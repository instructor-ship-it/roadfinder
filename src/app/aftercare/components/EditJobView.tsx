'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { findRoadNearGps } from '@/lib/offline-db';
import {
  AfterCareJob,
  AfterCareSign,
  SignCategory,
  SignDirection,
  RetrievalType,
  updateAfterCareJob,
  getAfterCarePresets,
  calculateJobStatus,
  getStatusInfo,
  formatAusDate,
  toIsoDate,
  getDefaultScheduledDate,
  generateShareText,
  generateId,
  calculateSignStatus,
  formatRetrievedDateTime,
  getCurrentTime,
} from '@/lib/aftercare';
import { fetchGpsFromSlk } from './gps';

interface EditJobViewProps {
  job: AfterCareJob;
  onBack: () => void;
  onSave: () => void;
}

export function EditJobView({ job: initialJob, onBack, onSave }: EditJobViewProps) {
  const [job, setJob] = useState<AfterCareJob>(initialJob);
  const [showAddSign, setShowAddSign] = useState(false);

  // Sign entry state
  const [signSlk, setSignSlk] = useState('');
  const [signCategory, setSignCategory] = useState<SignCategory>('surface');
  const [signType, setSignType] = useState('');
  const [signDescription, setSignDescription] = useState('');
  const [signDirection, setSignDirection] = useState<SignDirection>('True Left');
  const [bothSides, setBothSides] = useState(false);
  // Per-sign retrieval type (defaults to standard)
  const [signRetrievalType, setSignRetrievalType] = useState<RetrievalType>('standard');
  const [signRetrievalDate, setSignRetrievalDate] = useState<string>(getDefaultScheduledDate());

  // Captured GPS state
  const [capturedGps, setCapturedGps] = useState<{ lat: number; lon: number } | null>(null);
  const [isCapturingGps, setIsCapturingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  // Edit sign state
  const [editingSignId, setEditingSignId] = useState<string | null>(null);
  const [editSlk, setEditSlk] = useState('');
  const [editCategory, setEditCategory] = useState<SignCategory>('surface');
  const [editType, setEditType] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editDirection, setEditDirection] = useState<SignDirection>('True Left');
  const [editRetrievalType, setEditRetrievalType] = useState<RetrievalType>('standard');
  const [editRetrievalDate, setEditRetrievalDate] = useState('');

  // Get presets
  const presets = getAfterCarePresets();
  const currentPresets = presets[signCategory] || [];
  const editPresets = presets[editCategory] || [];

  // Update job field
  const updateField = (field: keyof AfterCareJob, value: any) => {
    setJob({ ...job, [field]: value });
  };

  // Capture current location via GPS
  const handleCaptureLocation = async () => {
    setIsCapturingGps(true);
    setGpsError(null);

    try {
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
        }
      } catch (e) {
        // Just use the GPS coords without SLK
      }
    } catch (e: any) {
      if (e.code === 1) {
        setGpsError('GPS permission denied.');
      } else if (e.code === 2) {
        setGpsError('GPS position unavailable.');
      } else if (e.code === 3) {
        setGpsError('GPS timeout.');
      } else {
        setGpsError('Failed to get GPS position.');
      }
    } finally {
      setIsCapturingGps(false);
    }
  };

  // Save changes
  const handleSaveChanges = async () => {
    // Fetch GPS coordinates for signs that don't have them
    const signsWithCoords = await Promise.all(
      job.signs.map(async (sign) => {
        if (sign.lat === null || sign.lon === null) {
          const coords = await fetchGpsFromSlk(job.road_id, sign.slk);
          if (coords) {
            return { ...sign, lat: coords.lat, lon: coords.lon };
          }
        }
        return sign;
      })
    );

    // Auto-generate job name with update timestamp
    let autoJobName = job.job_name;
    if (signsWithCoords.length > 0) {
      const slks = signsWithCoords.map((s) => s.slk);
      const minSlk = Math.min(...slks);
      const maxSlk = Math.max(...slks);
      const now = new Date();
      const dateStr = formatAusDate(now);
      const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;

      if (minSlk === maxSlk) {
        autoJobName = `${job.road_id}, ${minSlk.toFixed(2)}, ${dateStr} ${timeStr} (U)`;
      } else {
        autoJobName = `${job.road_id}, ${minSlk.toFixed(2)} - ${maxSlk.toFixed(2)}, ${dateStr} ${timeStr} (U)`;
      }
    }

    updateAfterCareJob(job.id, { ...job, job_name: autoJobName, signs: signsWithCoords });
    onSave();
  };

  // Add sign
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
      retrieval_type: signRetrievalType,
      retrieval_date: signRetrievalType === 'scheduled' ? signRetrievalDate : undefined,
      status: 'placed' as const,
      status_manually_set: false,
      notes: '',
    };

    if (bothSides) {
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
      setJob({ ...job, signs: [...job.signs, sign1, sign2] });
    } else {
      const newSign: AfterCareSign = {
        id: generateId(),
        ...baseSign,
        direction: signDirection,
      };
      setJob({ ...job, signs: [...job.signs, newSign] });
    }

    setSignSlk('');
    setSignType('');
    setSignDescription('');
    setCapturedGps(null);
    setShowAddSign(false);
  };

  // Remove sign
  const handleRemoveSign = (signId: string) => {
    setJob({ ...job, signs: job.signs.filter((s) => s.id !== signId) });
  };

  // Mark sign retrieved
  const handleMarkSignRetrieved = (signId: string) => {
    const updatedSigns = job.signs.map((s) =>
      s.id === signId
        ? {
            ...s,
            status: 'retrieved' as const,
            retrieved_date: toIsoDate(new Date()),
            retrieved_time: getCurrentTime(),
          }
        : s
    );
    setJob({ ...job, signs: updatedSigns });
  };

  // Mark sign for early retrieval (manual override)
  const handleMarkSignDueRetrieval = (signId: string) => {
    const updatedSigns = job.signs.map((s) =>
      s.id === signId ? { ...s, status: 'due-retrieval' as const, status_manually_set: true } : s
    );
    setJob({ ...job, signs: updatedSigns });
  };

  // Unretrieve sign (undo retrieved)
  const handleUnretrieveSign = (signId: string) => {
    const updatedSigns = job.signs.map((s) =>
      s.id === signId
        ? {
            ...s,
            status: 'placed' as const,
            retrieved_date: undefined,
            retrieved_time: undefined,
            status_manually_set: false,
          }
        : s
    );
    setJob({ ...job, signs: updatedSigns });
  };

  // Clear manual override
  const handleClearOverride = (signId: string) => {
    const updatedSigns = job.signs.map((s) =>
      s.id === signId ? { ...s, status_manually_set: false } : s
    );
    setJob({ ...job, signs: updatedSigns });
  };

  // Start editing a sign
  const handleStartEditSign = (sign: AfterCareSign) => {
    setEditingSignId(sign.id);
    setEditSlk(sign.slk.toString());
    setEditCategory(sign.category);
    setEditType(sign.sign_type);
    setEditDescription(sign.description);
    setEditDirection(sign.direction);
    setEditRetrievalType(sign.retrieval_type);
    setEditRetrievalDate(sign.retrieval_date || getDefaultScheduledDate());
  };

  // Save edited sign
  const handleSaveEditSign = () => {
    if (!editSlk || !editType) {
      alert('Please enter SLK and sign type');
      return;
    }

    const slk = parseFloat(editSlk);
    if (isNaN(slk)) {
      alert('Invalid SLK value');
      return;
    }

    const updatedSigns = job.signs.map((s) =>
      s.id === editingSignId
        ? {
            ...s,
            slk,
            category: editCategory,
            sign_type: editType,
            description: editDescription,
            direction: editDirection,
            retrieval_type: editRetrievalType,
            retrieval_date: editRetrievalType === 'scheduled' ? editRetrievalDate : undefined,
          }
        : s
    );
    setJob({ ...job, signs: updatedSigns });
    setEditingSignId(null);
  };

  // Cancel editing
  const handleCancelEdit = () => {
    setEditingSignId(null);
  };

  const status = calculateJobStatus(job);
  const statusInfo = getStatusInfo(status);

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <button onClick={onBack} className="text-blue-400 text-sm">
          ← Back
        </button>
        <h2 className="text-lg font-bold text-cyan-400">📋 Edit Job</h2>
        <div className="w-16"></div>
      </div>

      {/* Job Status */}
      <div className="bg-gray-800 rounded-lg p-3 mb-4">
        <div className="flex items-center gap-2">
          <span className={statusInfo.color}>{statusInfo.icon}</span>
          <span className={statusInfo.color}>{statusInfo.label}</span>
        </div>
        <p className="text-xs text-gray-500 mt-1">Created: {formatAusDate(job.date_created)}</p>
      </div>

      {/* Job Details */}
      <div className="bg-gray-800 rounded-lg p-4 mb-4">
        <h3 className="text-sm font-semibold text-gray-400 mb-3">Job Details</h3>

        <div className="space-y-3">
          <div>
            <label className="text-xs text-gray-500">
              Job Name <span className="text-gray-600">(auto-generated)</span>
            </label>
            <Input
              value={job.job_name}
              readOnly
              className="bg-gray-800 border-gray-600 text-gray-400 cursor-not-allowed"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs text-gray-500">
                Road ID <span className="text-gray-600">(locked)</span>
              </label>
              <Input
                value={job.road_id}
                readOnly
                className="bg-gray-800 border-gray-600 text-gray-400 font-mono cursor-not-allowed"
              />
            </div>
            <div>
              <label className="text-xs text-gray-500">
                Road Name <span className="text-gray-600">(auto)</span>
              </label>
              <Input
                value={job.road_name}
                readOnly
                className="bg-gray-800 border-gray-600 text-gray-400 cursor-not-allowed"
              />
            </div>
          </div>

          <div>
            <label className="text-xs text-gray-500">Notes</label>
            <textarea
              value={job.notes}
              onChange={(e) => updateField('notes', e.target.value)}
              className="w-full bg-gray-700 border border-gray-600 rounded-md p-2 text-white text-sm resize-none"
              rows={2}
            />
          </div>
        </div>
      </div>

      {/* Signs List */}
      <div className="bg-gray-800 rounded-lg p-4 mb-4">
        <div className="flex justify-between items-center mb-3">
          <h3 className="text-sm font-semibold text-gray-400">Signs ({job.signs.length})</h3>
          <Button
            onClick={() => setShowAddSign(!showAddSign)}
            size="sm"
            className={
              showAddSign ? 'bg-gray-600 hover:bg-gray-500' : 'bg-green-700 hover:bg-green-600'
            }
          >
            {showAddSign ? '✕ Cancel' : '➕ Add'}
          </Button>
        </div>

        {/* Add Sign Form */}
        {showAddSign && (
          <div className="bg-gray-700 rounded p-3 mb-3 space-y-2">
            <div className="flex gap-2">
              <Input
                value={signSlk}
                onChange={(e) => setSignSlk(e.target.value)}
                placeholder="SLK"
                className="bg-gray-600 border-gray-500 text-white flex-1"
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
              <p className="text-xs text-green-400">
                ✓ GPS captured: {capturedGps.lat.toFixed(5)}, {capturedGps.lon.toFixed(5)}
              </p>
            )}
            {gpsError && <p className="text-xs text-red-400">{gpsError}</p>}
            <select
              value={signCategory}
              onChange={(e) => {
                setSignCategory(e.target.value as SignCategory);
                setSignType('');
              }}
              className="w-full bg-gray-600 border border-gray-500 rounded-md p-2 text-white"
            >
              <option value="surface">Surface</option>
              <option value="speed">Speed</option>
              <option value="hazard">Hazard</option>
            </select>
            <select
              value={signType}
              onChange={(e) => setSignType(e.target.value)}
              className="w-full bg-gray-600 border border-gray-500 rounded-md p-2 text-white"
            >
              <option value="">Select sign type...</option>
              {currentPresets.map((preset) => (
                <option key={preset} value={preset}>
                  {preset}
                </option>
              ))}
            </select>
            <Input
              value={signDescription}
              onChange={(e) => setSignDescription(e.target.value)}
              placeholder="Description (optional)"
              className="bg-gray-600 border-gray-500 text-white"
            />
            {!bothSides && (
              <div className="flex gap-2">
                <button
                  onClick={() => setSignDirection('True Left')}
                  className={`flex-1 p-2 rounded border text-sm ${signDirection === 'True Left' ? 'bg-blue-800 border-blue-600' : 'bg-gray-600 border-gray-500'}`}
                >
                  True Left
                </button>
                <button
                  onClick={() => setSignDirection('True Right')}
                  className={`flex-1 p-2 rounded border text-sm ${signDirection === 'True Right' ? 'bg-yellow-800 border-yellow-600' : 'bg-gray-600 border-gray-500'}`}
                >
                  True Right
                </button>
              </div>
            )}

            {/* Retrieval Type for this sign */}
            <div className="border-t border-gray-600 pt-2 mt-2">
              <label className="text-xs text-gray-400 mb-1 block">Retrieval Type</label>
              <div className="grid grid-cols-3 gap-1 text-xs">
                <button
                  onClick={() => setSignRetrievalType('standard')}
                  className={`p-1.5 rounded border ${signRetrievalType === 'standard' ? 'bg-cyan-800 border-cyan-600' : 'bg-gray-600 border-gray-500'}`}
                >
                  Standard
                </button>
                <button
                  onClick={() => setSignRetrievalType('scheduled')}
                  className={`p-1.5 rounded border ${signRetrievalType === 'scheduled' ? 'bg-cyan-800 border-cyan-600' : 'bg-gray-600 border-gray-500'}`}
                >
                  Scheduled
                </button>
                <button
                  onClick={() => setSignRetrievalType('tba')}
                  className={`p-1.5 rounded border ${signRetrievalType === 'tba' ? 'bg-cyan-800 border-cyan-600' : 'bg-gray-600 border-gray-500'}`}
                >
                  TBA
                </button>
                <button
                  onClick={() => setSignRetrievalType('maintain-daily')}
                  className={`p-1.5 rounded border ${signRetrievalType === 'maintain-daily' ? 'bg-yellow-800 border-yellow-600' : 'bg-gray-600 border-gray-500'}`}
                >
                  Daily
                </button>
                <button
                  onClick={() => setSignRetrievalType('maintain-weekly')}
                  className={`p-1.5 rounded border ${signRetrievalType === 'maintain-weekly' ? 'bg-yellow-800 border-yellow-600' : 'bg-gray-600 border-gray-500'}`}
                >
                  Weekly
                </button>
                <button
                  onClick={() => setSignRetrievalType('maintain-monthly')}
                  className={`p-1.5 rounded border ${signRetrievalType === 'maintain-monthly' ? 'bg-yellow-800 border-yellow-600' : 'bg-gray-600 border-gray-500'}`}
                >
                  Monthly
                </button>
              </div>
              {signRetrievalType === 'scheduled' && (
                <Input
                  type="date"
                  value={signRetrievalDate}
                  onChange={(e) => setSignRetrievalDate(e.target.value)}
                  className="bg-gray-600 border-gray-500 text-white mt-2 text-sm"
                />
              )}
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={bothSides}
                onChange={(e) => setBothSides(e.target.checked)}
                className="rounded"
              />
              Both sides
            </label>
            <div className="flex gap-2">
              <Button onClick={handleAddSign} className="flex-1 bg-green-700 hover:bg-green-600">
                ✓ Add Sign
              </Button>
            </div>
          </div>
        )}

        {/* Signs */}
        <div className="space-y-2 max-h-96 overflow-y-auto">
          {job.signs.map((sign) => {
            const signStatus = calculateSignStatus(sign);
            const signStatusInfo = {
              color:
                signStatus === 'retrieved'
                  ? 'text-gray-500'
                  : signStatus === 'due-retrieval'
                    ? 'text-red-400'
                    : signStatus === 'due-maintenance' || signStatus === 'maintained'
                      ? 'text-yellow-400'
                      : 'text-green-400',
              dotColor:
                signStatus === 'retrieved'
                  ? 'bg-gray-600'
                  : signStatus === 'due-retrieval'
                    ? 'bg-red-500'
                    : signStatus === 'due-maintenance' || signStatus === 'maintained'
                      ? 'bg-yellow-500'
                      : 'bg-green-500',
              label:
                signStatus === 'retrieved'
                  ? 'Retrieved'
                  : signStatus === 'due-retrieval'
                    ? 'Due for Retrieval'
                    : signStatus === 'due-maintenance'
                      ? 'Due for Maintenance'
                      : signStatus === 'maintained'
                        ? 'Maintained'
                        : 'Active',
            };

            // If this sign is being edited, show edit form
            if (editingSignId === sign.id) {
              return (
                <div key={sign.id} className="bg-cyan-900/30 rounded p-3 border border-cyan-600">
                  <div className="text-xs text-cyan-400 mb-2 font-semibold">✏️ Editing Sign</div>

                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-xs text-gray-400">SLK</label>
                        <Input
                          value={editSlk}
                          onChange={(e) => setEditSlk(e.target.value)}
                          className="bg-gray-700 border-gray-600 text-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-xs text-gray-400">Direction</label>
                        <select
                          value={editDirection}
                          onChange={(e) => setEditDirection(e.target.value as SignDirection)}
                          className="w-full bg-gray-700 border border-gray-600 rounded-md p-2 text-white"
                        >
                          <option value="True Left">True Left (↑)</option>
                          <option value="True Right">True Right (↓)</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="text-xs text-gray-400">Category</label>
                      <select
                        value={editCategory}
                        onChange={(e) => {
                          setEditCategory(e.target.value as SignCategory);
                          setEditType('');
                        }}
                        className="w-full bg-gray-700 border border-gray-600 rounded-md p-2 text-white"
                      >
                        <option value="surface">Surface</option>
                        <option value="speed">Speed</option>
                        <option value="hazard">Hazard</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-xs text-gray-400">Sign Type</label>
                      <select
                        value={editType}
                        onChange={(e) => setEditType(e.target.value)}
                        className="w-full bg-gray-700 border border-gray-600 rounded-md p-2 text-white"
                      >
                        <option value="">Select...</option>
                        {editPresets.map((preset) => (
                          <option key={preset} value={preset}>
                            {preset}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-xs text-gray-400">Description</label>
                      <Input
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        className="bg-gray-700 border-gray-600 text-white"
                        placeholder="Optional"
                      />
                    </div>

                    {/* Retrieval Type */}
                    <div className="border-t border-gray-600 pt-2">
                      <label className="text-xs text-gray-400 mb-1 block">Retrieval Type</label>
                      <div className="grid grid-cols-3 gap-1 text-xs">
                        <button
                          onClick={() => setEditRetrievalType('standard')}
                          className={`p-2 rounded border ${editRetrievalType === 'standard' ? 'bg-cyan-800 border-cyan-600' : 'bg-gray-700 border-gray-600'}`}
                        >
                          Standard
                        </button>
                        <button
                          onClick={() => setEditRetrievalType('scheduled')}
                          className={`p-2 rounded border ${editRetrievalType === 'scheduled' ? 'bg-cyan-800 border-cyan-600' : 'bg-gray-700 border-gray-600'}`}
                        >
                          Scheduled
                        </button>
                        <button
                          onClick={() => setEditRetrievalType('tba')}
                          className={`p-2 rounded border ${editRetrievalType === 'tba' ? 'bg-gray-600 border-gray-500' : 'bg-gray-700 border-gray-600'}`}
                        >
                          TBA
                        </button>
                        <button
                          onClick={() => setEditRetrievalType('maintain-daily')}
                          className={`p-2 rounded border ${editRetrievalType === 'maintain-daily' ? 'bg-yellow-800 border-yellow-600' : 'bg-gray-700 border-gray-600'}`}
                        >
                          Daily
                        </button>
                        <button
                          onClick={() => setEditRetrievalType('maintain-weekly')}
                          className={`p-2 rounded border ${editRetrievalType === 'maintain-weekly' ? 'bg-yellow-800 border-yellow-600' : 'bg-gray-700 border-gray-600'}`}
                        >
                          Weekly
                        </button>
                        <button
                          onClick={() => setEditRetrievalType('maintain-monthly')}
                          className={`p-2 rounded border ${editRetrievalType === 'maintain-monthly' ? 'bg-yellow-800 border-yellow-600' : 'bg-gray-700 border-gray-600'}`}
                        >
                          Monthly
                        </button>
                      </div>
                      {editRetrievalType === 'scheduled' && (
                        <Input
                          type="date"
                          value={editRetrievalDate}
                          onChange={(e) => setEditRetrievalDate(e.target.value)}
                          className="bg-gray-700 border-gray-600 text-white mt-2 text-sm"
                        />
                      )}
                    </div>

                    <div className="flex gap-2 pt-2">
                      <Button
                        onClick={handleSaveEditSign}
                        className="flex-1 bg-green-700 hover:bg-green-600"
                      >
                        ✓ Save
                      </Button>
                      <Button
                        onClick={handleCancelEdit}
                        variant="outline"
                        className="flex-1 border-gray-600 text-gray-400"
                      >
                        ✕ Cancel
                      </Button>
                    </div>
                  </div>
                </div>
              );
            }

            // Normal sign display
            return (
              <div key={sign.id} className="bg-gray-700 rounded p-3 text-sm">
                {/* Sign Info Row */}
                <div className="flex items-center gap-2">
                  {/* Status Dot */}
                  <span
                    className={`w-3 h-3 rounded-full ${signStatusInfo.dotColor}`}
                    title={signStatusInfo.label}
                  ></span>
                  <span className="font-mono text-cyan-400 text-base">
                    SLK {sign.slk.toFixed(2)}
                  </span>
                  <span
                    className={`text-xs px-1.5 py-0.5 rounded ${sign.direction === 'True Left' ? 'bg-blue-900 text-blue-300' : 'bg-yellow-900 text-yellow-300'}`}
                  >
                    {sign.direction === 'True Left' ? 'TL ↑' : 'TR ↓'}
                  </span>
                  <span className="text-white">{sign.sign_type}</span>
                </div>

                {/* Retrieval Type & Manual Override Indicator */}
                <div className="flex items-center gap-2 mt-1.5 text-xs text-gray-400">
                  <span>
                    {sign.retrieval_type === 'standard'
                      ? '📋 2-day'
                      : sign.retrieval_type === 'scheduled'
                        ? `📅 ${sign.retrieval_date ? formatAusDate(sign.retrieval_date) : 'TBD'}`
                        : sign.retrieval_type === 'tba'
                          ? '⏳ TBA'
                          : sign.retrieval_type?.startsWith('maintain')
                            ? `🔧 ${sign.retrieval_type.replace('maintain-', '').charAt(0).toUpperCase() + sign.retrieval_type.replace('maintain-', '').slice(1)}`
                            : '📋 Standard'}
                  </span>
                  {sign.status_manually_set && (
                    <span className="text-orange-400 bg-orange-900/50 px-1.5 py-0.5 rounded">
                      MANUAL OVERRIDE
                    </span>
                  )}
                </div>

                {/* Description */}
                {sign.description && (
                  <div className="text-gray-500 text-xs mt-1">{sign.description}</div>
                )}

                {/* Retrieved Date */}
                {sign.status === 'retrieved' && sign.retrieved_date && (
                  <div className="text-green-400 text-xs mt-1.5">
                    ✓ Retrieved {formatRetrievedDateTime(sign)}
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex gap-1 mt-2">
                  {/* Edit Button */}
                  <Button
                    onClick={() => handleStartEditSign(sign)}
                    size="sm"
                    className="bg-blue-700 hover:bg-blue-600 text-xs h-7 px-2 flex-1"
                  >
                    Edt
                  </Button>

                  {/* Navigate Button */}
                  {sign.lat && sign.lon && (
                    <Button
                      onClick={() => {
                        window.open(
                          `https://www.google.com/maps/dir/?api=1&destination=${sign.lat},${sign.lon}&travelmode=driving`,
                          '_blank'
                        );
                      }}
                      size="sm"
                      className="bg-indigo-700 hover:bg-indigo-600 text-xs h-7 px-2 flex-1"
                    >
                      Nav
                    </Button>
                  )}

                  {/* Status Actions - depending on current state */}
                  {signStatus === 'retrieved' ? (
                    // Undo Retrieved
                    <Button
                      onClick={() => handleUnretrieveSign(sign.id)}
                      size="sm"
                      className="bg-amber-700 hover:bg-amber-600 text-xs h-7 px-2 flex-1"
                    >
                      Unret
                    </Button>
                  ) : (
                    <>
                      {/* Mark Retrieved */}
                      <Button
                        onClick={() => handleMarkSignRetrieved(sign.id)}
                        size="sm"
                        className="bg-green-700 hover:bg-green-600 text-xs h-7 px-2 flex-1"
                      >
                        Ret
                      </Button>

                      {/* Manual Override or Clear Override */}
                      {sign.status_manually_set ? (
                        <Button
                          onClick={() => handleClearOverride(sign.id)}
                          size="sm"
                          className="bg-orange-700 hover:bg-orange-600 text-xs h-7 px-2 flex-1"
                        >
                          Clear
                        </Button>
                      ) : (
                        <Button
                          onClick={() => handleMarkSignDueRetrieval(sign.id)}
                          size="sm"
                          className="bg-pink-700 hover:bg-pink-600 text-xs h-7 px-2 flex-1"
                        >
                          Early
                        </Button>
                      )}
                    </>
                  )}

                  {/* Delete */}
                  <Button
                    onClick={() => {
                      if (confirm('Delete this sign?')) handleRemoveSign(sign.id);
                    }}
                    size="sm"
                    className="bg-red-700 hover:bg-red-600 text-xs h-7 px-2 flex-1"
                  >
                    Del
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="flex gap-2 mb-4">
        <Button
          onClick={() => {
            const now = toIsoDate(new Date());
            const currentTime = getCurrentTime();
            const updatedSigns = job.signs.map((s) => ({
              ...s,
              status: 'retrieved' as const,
              retrieved_date: now,
              retrieved_time: currentTime,
            }));
            setJob({ ...job, signs: updatedSigns, status: 'retrieved' });
          }}
          className="flex-1 bg-green-700 hover:bg-green-600"
        >
          ✓ All Retrieved
        </Button>
        <Button
          onClick={() => {
            navigator.clipboard.writeText(generateShareText(job));
            alert('Copied to clipboard!');
          }}
          className="flex-1 bg-indigo-700 hover:bg-indigo-600"
        >
          📤 Share
        </Button>
      </div>

      {/* Save Button */}
      <Button
        onClick={handleSaveChanges}
        className="w-full bg-cyan-700 hover:bg-cyan-600 h-12 text-base"
      >
        💾 Save Changes
      </Button>
    </div>
  );
}

// ============================================
// PRESETS VIEW
// ============================================

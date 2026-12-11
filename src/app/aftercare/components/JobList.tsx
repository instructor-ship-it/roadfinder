'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  AfterCareJob,
  MapFilter,
  calculateJobStatus,
  getStatusInfo,
  formatAusDate,
  getSignStatusCounts,
  calculateSignStatus,
} from '@/lib/aftercare';

interface JobSectionProps {
  title: string;
  jobs: AfterCareJob[];
  onEdit: (job: AfterCareJob) => void;
  onDelete: (jobId: string) => void;
  onArchive?: (jobId: string) => void;
  onUnarchive?: (jobId: string) => void;
  onShare?: (job: AfterCareJob) => void;
  onMap?: (job: AfterCareJob, filter: MapFilter) => void;
  onMarkRetrieved?: (jobId: string) => void;
  onMarkMaintained?: (jobId: string) => void;
  defaultExpanded?: boolean;
}

export function JobSection({
  title,
  jobs,
  onEdit,
  onDelete,
  onArchive,
  onUnarchive,
  onShare,
  onMap,
  onMarkRetrieved,
  onMarkMaintained,
  defaultExpanded = true,
}: JobSectionProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  if (jobs.length === 0) return null;

  return (
    <div className="mb-4">
      {title && (
        <button
          onClick={() => setExpanded(!expanded)}
          className="w-full text-left text-sm font-semibold text-gray-400 mb-2 flex items-center gap-1"
        >
          <span className={`transition-transform ${expanded ? 'rotate-90' : ''}`}>›</span>
          {title} ({jobs.length})
        </button>
      )}

      {expanded && (
        <div className="space-y-2">
          {jobs.map((job) => (
            <JobCard
              key={job.id}
              job={job}
              onEdit={() => onEdit(job)}
              onDelete={() => onDelete(job.id)}
              onArchive={onArchive ? () => onArchive(job.id) : undefined}
              onUnarchive={onUnarchive ? () => onUnarchive(job.id) : undefined}
              onShare={onShare ? () => onShare(job) : undefined}
              onMap={onMap ? (filter) => onMap(job, filter) : undefined}
              onMarkRetrieved={onMarkRetrieved ? () => onMarkRetrieved(job.id) : undefined}
              onMarkMaintained={onMarkMaintained ? () => onMarkMaintained(job.id) : undefined}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================
// JOB CARD COMPONENT
// ============================================

interface JobCardProps {
  job: AfterCareJob;
  onEdit: () => void;
  onDelete: () => void;
  onArchive?: () => void;
  onUnarchive?: () => void;
  onShare?: () => void;
  onMap?: (filter: MapFilter) => void;
  onMarkRetrieved?: () => void;
  onMarkMaintained?: () => void;
}

export function JobCard({
  job,
  onEdit,
  onDelete,
  onArchive,
  onUnarchive,
  onShare,
  onMap,
  onMarkRetrieved,
  onMarkMaintained,
}: JobCardProps) {
  const [showActions, setShowActions] = useState(false);

  const status = calculateJobStatus(job);
  const statusInfo = getStatusInfo(status);
  const statusCounts = getSignStatusCounts(job);

  // Check which signs have GPS coords for map buttons (single pass — was 4 separate .some() calls)
  const hasGpsCoords = job.signs.some((s) => s.lat && s.lon);
  let hasActiveWithGps = false;
  let hasRetrievalWithGps = false;
  let hasMaintenanceWithGps = false;
  for (const s of job.signs) {
    if (!s.lat || !s.lon) continue;
    const st = calculateSignStatus(s);
    if (st !== 'retrieved') hasActiveWithGps = true;
    if (st === 'due-retrieval') hasRetrievalWithGps = true;
    if (st === 'due-maintenance' || st === 'maintained') hasMaintenanceWithGps = true;
  }

  // Get SLK range
  const slks = job.signs.map((s) => s.slk);
  const minSlk = slks.length > 0 ? Math.min(...slks) : 0;
  const maxSlk = slks.length > 0 ? Math.max(...slks) : 0;
  const slkRange =
    minSlk === maxSlk ? minSlk.toFixed(2) : `${minSlk.toFixed(2)} - ${maxSlk.toFixed(2)}`;

  return (
    <div className="bg-gray-800 rounded-lg p-3">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <span className="font-mono text-green-400">{job.road_id}</span>
            {job.road_name && <span className="text-xs text-gray-400">{job.road_name}</span>}
            <span className="text-xs text-gray-500">{formatAusDate(job.date_created)}</span>
          </div>
          <p className="text-white text-sm font-medium mt-1">{job.job_name}</p>
        </div>
        <button
          onClick={() => setShowActions(!showActions)}
          className="text-gray-500 hover:text-gray-300 p-1"
        >
          ⋮
        </button>
      </div>

      {/* Status & Info */}
      <div className="mt-2 text-xs">
        <div className="flex items-center gap-2">
          <span className={statusInfo.color}>{statusInfo.icon}</span>
          <span className={statusInfo.color}>{statusInfo.label}</span>
        </div>
      </div>

      {/* Status Badges */}
      <div className="mt-2 flex flex-wrap gap-2 text-xs">
        {statusCounts.dueRetrieval > 0 && (
          <span className="bg-red-900/50 text-red-400 px-2 py-0.5 rounded-full">
            🔴 {statusCounts.dueRetrieval} retrieval
          </span>
        )}
        {statusCounts.dueMaintenance > 0 && (
          <span className="bg-yellow-900/50 text-yellow-400 px-2 py-0.5 rounded-full">
            🟡 {statusCounts.dueMaintenance} maintenance
          </span>
        )}
        {statusCounts.active > 0 && (
          <span className="bg-green-900/50 text-green-400 px-2 py-0.5 rounded-full">
            🟢 {statusCounts.active} active
          </span>
        )}
        {statusCounts.retrieved > 0 && (
          <span className="bg-gray-700 text-gray-400 px-2 py-0.5 rounded-full">
            ✅ {statusCounts.retrieved} retrieved
          </span>
        )}
      </div>

      {/* Map Buttons */}
      {onMap && hasGpsCoords && (
        <div className="mt-2 flex flex-wrap gap-1 justify-end">
          {hasActiveWithGps && (
            <Button
              onClick={() => onMap('all')}
              size="sm"
              className="bg-teal-700 hover:bg-teal-600 text-xs h-7"
            >
              All
            </Button>
          )}
          {hasRetrievalWithGps && (
            <Button
              onClick={() => onMap('retrieval')}
              size="sm"
              className="bg-red-700 hover:bg-red-600 text-xs h-7"
            >
              Retrieval
            </Button>
          )}
          {hasMaintenanceWithGps && (
            <Button
              onClick={() => onMap('maintenance')}
              size="sm"
              className="bg-yellow-700 hover:bg-yellow-600 text-xs h-7"
            >
              Maintain
            </Button>
          )}
        </div>
      )}

      {/* Actions */}
      {showActions && (
        <div className="mt-3 pt-3 border-t border-gray-700 flex gap-1">
          <Button
            onClick={onEdit}
            size="sm"
            className="bg-blue-700 hover:bg-blue-600 text-xs h-7 px-2 flex-1"
          >
            Edt
          </Button>
          {onMarkRetrieved && (statusCounts.dueRetrieval > 0 || statusCounts.active > 0) && (
            <Button
              onClick={onMarkRetrieved}
              size="sm"
              className="bg-green-700 hover:bg-green-600 text-xs h-7 px-2 flex-1"
            >
              Ret
            </Button>
          )}
          {onMarkMaintained && statusCounts.dueMaintenance > 0 && (
            <Button
              onClick={onMarkMaintained}
              size="sm"
              className="bg-yellow-700 hover:bg-yellow-600 text-xs h-7 px-2 flex-1"
            >
              Maint
            </Button>
          )}
          {onShare && (
            <Button
              onClick={onShare}
              size="sm"
              className="bg-indigo-700 hover:bg-indigo-600 text-xs h-7 px-2 flex-1"
            >
              Share
            </Button>
          )}
          {onArchive && (
            <Button
              onClick={onArchive}
              size="sm"
              className="bg-amber-700 hover:bg-amber-600 text-xs h-7 px-2 flex-1"
            >
              Arch
            </Button>
          )}
          {onUnarchive && (
            <Button
              onClick={onUnarchive}
              size="sm"
              className="bg-amber-700 hover:bg-amber-600 text-xs h-7 px-2 flex-1"
            >
              Unarch
            </Button>
          )}
          <Button
            onClick={onDelete}
            size="sm"
            className="bg-red-700 hover:bg-red-600 text-xs h-7 px-2 flex-1"
          >
            Del
          </Button>
        </div>
      )}
    </div>
  );
}

// ============================================
// ADD JOB VIEW
// ============================================

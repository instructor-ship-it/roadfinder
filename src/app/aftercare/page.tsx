'use client';

import { useState, useEffect, useMemo, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { initDB, isOfflineDataAvailable as checkOfflineData } from '@/lib/offline-db';
import {
  AfterCareJob,
  AfterCareSign,
  MapFilter,
  getAfterCareJobs,
  deleteAfterCareJob,
  archiveAfterCareJob,
  unarchiveAfterCareJob,
  markAllSignsRetrieved,
  markAllSignsMaintained,
  getJobsGroupedByStatus,
  getAfterCareStats,
  formatAusDate,
  generateShareText,
  generateMapsUrl,
  exportAllJobs,
  importJobs,
  calculateSignStatus,
  getNearbySigns,
  formatRetrievedDateTime,
} from '@/lib/aftercare';
import { APP_VERSION } from '@/components/SettingsDrawer';
import {
  optimizeRoute,
  getAllSignsDueForRetrieval,
  getAllSignsDueForMaintenance,
  countSignsByStatus,
  generateReport,
} from '@/lib/route-optimizer';
import { usePromptDialog } from '@/components/ui/prompt-dialog';
import { JobSection } from './components/JobList';
import { AddJobView } from './components/AddJobView';
import { EditJobView } from './components/EditJobView';
import { PresetsView } from './components/PresetsView';

// ============================================
// MAIN COMPONENT
// ============================================

function AfterCareContent() {
  // Prompt dialog for JSON import
  const promptDialog = usePromptDialog();

  // Get query params for filtering
  const searchParams = useSearchParams();
  const filterRoadId = searchParams.get('road_id');
  const filterSlk = searchParams.get('slk');
  const filterDirection = searchParams.get('direction') as 'increasing' | 'decreasing' | null;
  const filterLookahead = searchParams.get('lookahead');

  // State
  const [offlineReady, setOfflineReady] = useState(false);
  const [jobs, setJobs] = useState<AfterCareJob[]>([]);
  const [stats, setStats] = useState<ReturnType<typeof getAfterCareStats> | null>(null);
  const [view, setView] = useState<'list' | 'add' | 'edit' | 'presets'>('list');
  const [editingJob, setEditingJob] = useState<AfterCareJob | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  // Route optimization state
  const [isOptimizing, setIsOptimizing] = useState(false);

  // Report modal state
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportType, setReportType] = useState<'status' | 'retrieved'>('status');
  const [reportDateStart, setReportDateStart] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30); // Default to 30 days ago
    return d.toISOString().split('T')[0];
  });
  const [reportDateEnd, setReportDateEnd] = useState<string>(() => {
    return new Date().toISOString().split('T')[0];
  });

  // Check if we're in filtered mode
  const isFilteredMode = !!(filterRoadId && filterSlk);

  // Get filtered nearby signs when in filtered mode
  const filteredSigns = useMemo(() => {
    if (!isFilteredMode || !filterRoadId || !filterSlk) return [];
    const slk = parseFloat(filterSlk);
    const lookahead = filterLookahead ? parseFloat(filterLookahead) : 5;
    const direction = filterDirection || 'increasing';
    return getNearbySigns(filterRoadId, slk, direction, lookahead);
  }, [isFilteredMode, filterRoadId, filterSlk, filterDirection, filterLookahead]);

  // Get unique job IDs from filtered signs
  const filteredJobIds = useMemo(() => {
    return [...new Set(filteredSigns.map((s) => s.job.id))];
  }, [filteredSigns]);

  // Refresh jobs and stats (defined first for use in useEffect)
  const refreshData = () => {
    const allJobs = getAfterCareJobs();
    setJobs(allJobs);
    setStats(getAfterCareStats());
  };

  // Count signs by status across all jobs for route buttons
  const signStatusCounts = useMemo(() => {
    return countSignsByStatus(jobs);
  }, [jobs]);

  // Load data on mount
  useEffect(() => {
    const init = async () => {
      try {
        await initDB();
        const hasData = await checkOfflineData();
        setOfflineReady(hasData);
      } catch (e) {
        console.error('Failed to init offline DB:', e);
      }

      refreshData();
    };
    init();
  }, []);

  // Group jobs by status (filtered if in filtered mode)
  const groupedJobs = useMemo(() => {
    const allGroups = getJobsGroupedByStatus();

    if (!isFilteredMode) return allGroups;

    // Filter each group to only include jobs with matching signs
    return {
      dueRetrieval: allGroups.dueRetrieval.filter((j) => filteredJobIds.includes(j.id)),
      dueMaintenance: allGroups.dueMaintenance.filter((j) => filteredJobIds.includes(j.id)),
      tba: allGroups.tba.filter((j) => filteredJobIds.includes(j.id)),
      active: allGroups.active.filter((j) => filteredJobIds.includes(j.id)),
      retrieved: allGroups.retrieved.filter((j) => filteredJobIds.includes(j.id)),
      archived: allGroups.archived.filter((j) => filteredJobIds.includes(j.id)),
    };
    // jobs is an intentional reactive trigger — recompute grouping when job list changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jobs, isFilteredMode, filteredJobIds]);

  // Handle job deletion
  const handleDeleteJob = (jobId: string) => {
    if (confirm('Are you sure you want to delete this job? This cannot be undone.')) {
      deleteAfterCareJob(jobId);
      refreshData();
    }
  };

  // Handle archive
  const handleArchive = (jobId: string) => {
    archiveAfterCareJob(jobId);
    refreshData();
  };

  // Handle unarchive
  const handleUnarchive = (jobId: string) => {
    unarchiveAfterCareJob(jobId);
    refreshData();
  };

  // Handle mark all retrieved
  const handleMarkAllRetrieved = (jobId: string) => {
    markAllSignsRetrieved(jobId);
    refreshData();
  };

  // Handle mark all maintained
  const handleMarkAllMaintained = (jobId: string) => {
    markAllSignsMaintained(jobId);
    refreshData();
  };

  // Handle share
  const handleShare = (job: AfterCareJob) => {
    const text = generateShareText(job);
    if (navigator.share) {
      navigator
        .share({
          title: `AfterCare: ${job.job_name}`,
          text: text,
        })
        .catch(() => {});
    } else {
      navigator.clipboard.writeText(text);
      alert('Job details copied to clipboard!');
    }
  };

  // Handle map with filter
  const handleOpenMap = (job: AfterCareJob, filter: MapFilter = 'all') => {
    const url = generateMapsUrl(job, filter);
    if (url) {
      window.open(url, '_blank');
    } else {
      const filterText =
        filter === 'retrieval'
          ? 'due for retrieval'
          : filter === 'maintenance'
            ? 'due for maintenance'
            : 'active';
      alert(`No signs ${filterText} with GPS coordinates available.`);
    }
  };

  // Handle optimized route for all retrieval signs
  const handleOpenAllRetrievalRoute = async () => {
    setIsOptimizing(true);
    try {
      const signs = getAllSignsDueForRetrieval(jobs);
      if (signs.length === 0) {
        alert('No signs with GPS coordinates due for retrieval');
        return;
      }
      const result = await optimizeRoute(signs);
      if (result) {
        window.open(result.googleMapsUrl, '_blank');
      } else {
        alert('Failed to optimize route');
      }
    } catch (e) {
      console.error('Route optimization error:', e);
      alert('Failed to optimize route');
    } finally {
      setIsOptimizing(false);
    }
  };

  // Handle optimized route for all maintenance signs
  const handleOpenAllMaintenanceRoute = async () => {
    setIsOptimizing(true);
    try {
      const signs = getAllSignsDueForMaintenance(jobs);
      if (signs.length === 0) {
        alert('No signs with GPS coordinates due for maintenance');
        return;
      }
      const result = await optimizeRoute(signs);
      if (result) {
        window.open(result.googleMapsUrl, '_blank');
      } else {
        alert('Failed to optimize route');
      }
    } catch (e) {
      console.error('Route optimization error:', e);
      alert('Failed to optimize route');
    } finally {
      setIsOptimizing(false);
    }
  };

  // Handle print status report (original report)
  const handlePrintStatusReport = () => {
    const report = generateReport(jobs);
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Please allow popups to print the report');
      return;
    }

    const html = `
<!DOCTYPE html>
<html>
<head>
  <title>AfterCare Report</title>
  <style>
    body { font-family: Arial, sans-serif; padding: 20px; font-size: 12px; }
    h1 { font-size: 20px; margin-bottom: 10px; }
    h2 { font-size: 14px; margin-top: 20px; border-bottom: 1px solid #333; padding-bottom: 5px; }
    .stats { background: #f5f5f5; padding: 10px; margin-bottom: 20px; }
    .stat { display: inline-block; margin-right: 20px; }
    .stat-label { color: #666; font-size: 10px; }
    .stat-value { font-size: 18px; font-weight: bold; }
    .job { border: 1px solid #ddd; padding: 10px; margin-bottom: 10px; }
    .job-header { font-weight: bold; }
    .sign { padding: 5px 0; border-bottom: 1px solid #eee; }
    .badge { display: inline-block; padding: 2px 6px; border-radius: 3px; font-size: 10px; }
    .badge-retrieval { background: #fee2e2; color: #991b1b; }
    .badge-maintenance { background: #fef9c3; color: #92400e; }
    .badge-active { background: #dcfce7; color: #166534; }
    @media print { body { -webkit-print-color-adjust: exact; } }
  </style>
</head>
<body>
  <h1>🚧 AfterCare Signs Report</h1>
  <p>Generated: ${formatAusDate(new Date())}</p>
  
  <div class="stats">
    <div class="stat"><div class="stat-label">Jobs</div><div class="stat-value">${report.summary.totalJobs}</div></div>
    <div class="stat"><div class="stat-label">Signs</div><div class="stat-value">${report.summary.totalSigns}</div></div>
    <div class="stat"><div class="stat-label">Due Retrieval</div><div class="stat-value" style="color:#dc2626">${report.summary.dueRetrieval}</div></div>
    <div class="stat"><div class="stat-label">Due Maintenance</div><div class="stat-value" style="color:#d97706">${report.summary.dueMaintenance}</div></div>
  </div>
  
  <h2>Jobs Due for Retrieval (${report.jobsByStatus.dueRetrieval.length})</h2>
  ${
    report.jobsByStatus.dueRetrieval
      .map(
        (job) => `
    <div class="job">
      <div class="job-header">${job.road_id} - ${job.road_name || 'N/A'}</div>
      <div>${job.job_name}</div>
      ${job.signs
        .filter((s) => calculateSignStatus(s) === 'due-retrieval')
        .map(
          (s) => `
        <div class="sign">SLK ${s.slk.toFixed(2)} - ${s.sign_type} (${s.direction === 'True Left' ? 'TL' : 'TR'}) ${s.description ? '- ' + s.description : ''}</div>
      `
        )
        .join('')}
    </div>
  `
      )
      .join('') || '<p>None</p>'
  }
  
  <h2>Jobs Due for Maintenance (${report.jobsByStatus.dueMaintenance.length})</h2>
  ${
    report.jobsByStatus.dueMaintenance
      .map(
        (job) => `
    <div class="job">
      <div class="job-header">${job.road_id} - ${job.road_name || 'N/A'}</div>
      <div>${job.job_name}</div>
      ${job.signs
        .filter((s) => {
          const st = calculateSignStatus(s);
          return st === 'due-maintenance' || st === 'maintained';
        })
        .map(
          (s) => `
        <div class="sign">SLK ${s.slk.toFixed(2)} - ${s.sign_type} (${s.direction === 'True Left' ? 'TL' : 'TR'}) ${s.description ? '- ' + s.description : ''}</div>
      `
        )
        .join('')}
    </div>
  `
      )
      .join('') || '<p>None</p>'
  }
  
  <h2>Active Jobs (${report.jobsByStatus.active.length})</h2>
  ${
    report.jobsByStatus.active
      .map(
        (job) => `
    <div class="job">
      <div class="job-header">${job.road_id} - ${job.road_name || 'N/A'}</div>
      <div>${job.job_name} (${job.signs.length} signs)</div>
    </div>
  `
      )
      .join('') || '<p>None</p>'
  }
  
  <p style="margin-top:30px; text-align:center; color:#999; font-size:10px;">
    AfterCare Signs v${APP_VERSION}
  </p>
</body>
</html>`;

    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.print();
  };

  // Handle print retrieved signage report (new report)
  const handlePrintRetrievedReport = () => {
    // Get all retrieved signs with their retrieved_date
    const retrievedSigns: (AfterCareSign & {
      job: AfterCareJob;
      effectiveRetrievedDate: string;
    })[] = [];

    for (const job of jobs) {
      for (const sign of job.signs) {
        if (sign.status === 'retrieved') {
          // Use retrieved_date if available, otherwise use placed_date as fallback
          const effectiveDate = sign.retrieved_date || sign.placed_date;
          retrievedSigns.push({
            ...sign,
            job,
            effectiveRetrievedDate: effectiveDate,
          });
        }
      }
    }

    // Filter by date range
    const startDate = new Date(reportDateStart);
    const endDate = new Date(reportDateEnd);
    endDate.setHours(23, 59, 59, 999); // End of day

    const filteredSigns = retrievedSigns.filter((s) => {
      const signDate = new Date(s.effectiveRetrievedDate);
      return signDate >= startDate && signDate <= endDate;
    });

    // Group signs by job
    const signsByJob = new Map<AfterCareJob, typeof filteredSigns>();
    for (const sign of filteredSigns) {
      const existing = signsByJob.get(sign.job) || [];
      existing.push(sign);
      signsByJob.set(sign.job, existing);
    }

    // Sort signs within each job by retrieved date descending
    for (const [job, signs] of signsByJob) {
      signs.sort((a, b) => {
        const dateA = new Date(
          a.effectiveRetrievedDate + (a.retrieved_time ? `T${a.retrieved_time}` : '')
        );
        const dateB = new Date(
          b.effectiveRetrievedDate + (b.retrieved_time ? `T${b.retrieved_time}` : '')
        );
        return dateB.getTime() - dateA.getTime();
      });
    }

    // Sort jobs by most recent retrieval date (descending)
    const sortedJobs = Array.from(signsByJob.keys()).sort((jobA, jobB) => {
      const signsA = signsByJob.get(jobA) || [];
      const signsB = signsByJob.get(jobB) || [];
      // Get the most recent retrieval date from each job's signs
      const latestA =
        signsA.length > 0
          ? new Date(
              signsA[0].effectiveRetrievedDate +
                (signsA[0].retrieved_time ? `T${signsA[0].retrieved_time}` : '')
            ).getTime()
          : 0;
      const latestB =
        signsB.length > 0
          ? new Date(
              signsB[0].effectiveRetrievedDate +
                (signsB[0].retrieved_time ? `T${signsB[0].retrieved_time}` : '')
            ).getTime()
          : 0;
      return latestB - latestA;
    });

    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Please allow popups to print the report');
      return;
    }

    const html = `
<!DOCTYPE html>
<html>
<head>
  <title>Retrieved Signage Report</title>
  <style>
    body { font-family: Arial, sans-serif; padding: 20px; font-size: 12px; }
    h1 { font-size: 20px; margin-bottom: 5px; }
    h2 { font-size: 14px; margin-top: 20px; border-bottom: 1px solid #333; padding-bottom: 5px; }
    .date-range { color: #666; margin-bottom: 20px; }
    .stats { background: #f5f5f5; padding: 10px; margin-bottom: 20px; }
    .stat { display: inline-block; margin-right: 20px; }
    .stat-label { color: #666; font-size: 10px; }
    .stat-value { font-size: 18px; font-weight: bold; }
    .job-group { margin-bottom: 20px; border: 1px solid #ddd; border-radius: 4px; overflow: hidden; }
    .job-header { background: #e8f4f8; padding: 10px; border-bottom: 1px solid #ddd; }
    .job-header h3 { margin: 0 0 5px 0; font-size: 14px; }
    .job-header .job-meta { font-size: 11px; color: #666; }
    .job-header .road-id { font-family: monospace; font-weight: bold; color: #333; }
    table { width: 100%; border-collapse: collapse; }
    th, td { padding: 6px 8px; text-align: left; border-bottom: 1px solid #eee; }
    th { background: #f9f9f9; font-weight: bold; font-size: 11px; }
    .retrieved-date { white-space: nowrap; }
    @media print { body { -webkit-print-color-adjust: exact; } }
  </style>
</head>
<body>
  <h1>✅ Retrieved Signage Report</h1>
  <p class="date-range">Date Range: ${formatAusDate(reportDateStart)} to ${formatAusDate(reportDateEnd)}</p>
  
  <div class="stats">
    <div class="stat"><div class="stat-label">Total Retrieved</div><div class="stat-value">${filteredSigns.length}</div></div>
    <div class="stat"><div class="stat-label">Jobs Involved</div><div class="stat-value">${sortedJobs.length}</div></div>
  </div>
  
  ${
    filteredSigns.length === 0
      ? '<p>No signage retrieved in this date range.</p>'
      : sortedJobs
          .map((job) => {
            const jobSigns = signsByJob.get(job) || [];
            return `
    <div class="job-group">
      <div class="job-header">
        <h3>${job.job_name}</h3>
        <div class="job-meta">
          <span class="road-id">${job.road_id}</span>
          ${job.road_name ? ` - ${job.road_name}` : ''}
          <span style="margin-left: 15px;">${jobSigns.length} sign${jobSigns.length !== 1 ? 's' : ''} retrieved</span>
        </div>
      </div>
      <table>
        <thead>
          <tr>
            <th>Retrieved Date</th>
            <th>SLK</th>
            <th>Sign Type</th>
            <th>Direction</th>
            <th>Description</th>
          </tr>
        </thead>
        <tbody>
          ${jobSigns
            .map(
              (s) => `
            <tr>
              <td class="retrieved-date">${formatRetrievedDateTime(s) || formatAusDate(s.effectiveRetrievedDate)}</td>
              <td>${s.slk.toFixed(2)}</td>
              <td>${s.sign_type}</td>
              <td>${s.direction === 'True Left' ? 'TL' : 'TR'}</td>
              <td>${s.description || '-'}</td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;
          })
          .join('')
  }
  
  <p style="margin-top:30px; text-align:center; color:#999; font-size:10px;">
    AfterCare Signs v${APP_VERSION} - Generated: ${formatAusDate(new Date())}
  </p>
</body>
</html>`;

    printWindow.document.write(html);
    printWindow.document.close();
    printWindow.print();
  };

  // Handle report button click
  const handleReportClick = () => {
    setShowReportModal(true);
  };

  // Handle report execution
  const handleExecuteReport = () => {
    setShowReportModal(false);
    if (reportType === 'status') {
      handlePrintStatusReport();
    } else {
      handlePrintRetrievedReport();
    }
  };

  return (
    <div className="min-h-screen bg-gray-900 text-white p-4 max-w-lg mx-auto">
      {/* Back Link */}
      <a
        href="/"
        className="inline-flex items-center text-blue-400 text-sm mb-4 hover:text-blue-300"
      >
        ← Back to Work Zone Locator
      </a>

      {/* Header */}
      <div className="text-center mb-4">
        <h1 className="text-xl font-bold text-cyan-400">🚧 AfterCare Signs</h1>
        <p className="text-xs text-gray-400">
          v{APP_VERSION} {offlineReady && <span className="text-green-400">• Offline Ready</span>}
        </p>
      </div>

      {/* Filtered View Indicator */}
      {isFilteredMode && (
        <div className="bg-cyan-900/40 border border-cyan-700/50 rounded-lg p-3 mb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-cyan-400">📍</span>
              <div>
                <span className="text-cyan-300 text-sm font-medium">Filtered View</span>
                <p className="text-xs text-gray-400">
                  {filterRoadId} @ SLK {filterSlk} ({filterLookahead || 5}km radius)
                </p>
              </div>
            </div>
            <a
              href="/aftercare"
              className="text-xs bg-gray-700 hover:bg-gray-600 px-2 py-1 rounded"
            >
              Clear Filter
            </a>
          </div>
          <div className="mt-2 text-xs text-gray-400">
            {filteredSigns.length} sign{filteredSigns.length !== 1 ? 's' : ''} found in{' '}
            {filteredJobIds.length} job{filteredJobIds.length !== 1 ? 's' : ''}
          </div>
        </div>
      )}

      {/* View Switcher */}
      {view === 'list' && (
        <>
          {/* Stats Summary */}
          {stats && !isFilteredMode && (
            <div className="bg-gray-800 rounded-lg p-3 mb-4">
              <div className="flex justify-between text-sm">
                <div>
                  <span className="text-gray-400">Jobs: </span>
                  <span className="text-white">{stats.totalJobs}</span>
                </div>
                <div>
                  <span className="text-gray-400">Signs: </span>
                  <span className="text-white">{stats.totalSigns}</span>
                </div>
                <div>
                  <span className="text-gray-400">Awaiting: </span>
                  <span className="text-yellow-400">{stats.signsAwaitingRetrieval}</span>
                </div>
              </div>
              {(stats.dueForRetrieval > 0 || stats.dueForMaintenance > 0 || stats.tbaJobs > 0) && (
                <div className="mt-2 pt-2 border-t border-gray-700 flex gap-3 text-xs">
                  {stats.dueForRetrieval > 0 && (
                    <span className="text-red-400">🔴 {stats.dueForRetrieval} retrieval</span>
                  )}
                  {stats.dueForMaintenance > 0 && (
                    <span className="text-yellow-400">
                      🟡 {stats.dueForMaintenance} maintenance
                    </span>
                  )}
                  {stats.tbaJobs > 0 && (
                    <span className="text-gray-400">⚪ {stats.tbaJobs} TBA</span>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-2 mb-4">
            <Button onClick={() => setView('add')} className="flex-1 bg-cyan-700 hover:bg-cyan-600">
              ➕ New Job
            </Button>
            <Link href="/aftercare/map" className="flex-1">
              <Button
                variant="outline"
                className="w-full border-teal-700 text-teal-400 bg-teal-900/30"
              >
                🗺️ Map
              </Button>
            </Link>
            <Button
              onClick={() => setView('presets')}
              variant="outline"
              className="flex-1 border-cyan-700 text-cyan-400 bg-cyan-900/30"
            >
              ⚙️ Presets
            </Button>
          </div>

          {/* Route Optimization & Print Buttons */}
          {(signStatusCounts.dueRetrieval > 0 ||
            signStatusCounts.dueMaintenance > 0 ||
            jobs.length > 0) && (
            <div className="bg-gray-800 rounded-lg p-3 mb-4">
              <div className="flex gap-2 flex-wrap">
                {signStatusCounts.dueRetrieval > 0 && (
                  <Button
                    onClick={handleOpenAllRetrievalRoute}
                    disabled={isOptimizing}
                    className="flex-1 bg-red-700 hover:bg-red-600 text-xs h-7 min-w-[100px]"
                  >
                    {isOptimizing ? '⏳' : `🔴 Retrieve (${signStatusCounts.dueRetrieval})`}
                  </Button>
                )}
                {signStatusCounts.dueMaintenance > 0 && (
                  <Button
                    onClick={handleOpenAllMaintenanceRoute}
                    disabled={isOptimizing}
                    className="flex-1 bg-yellow-700 hover:bg-yellow-600 text-xs h-7 min-w-[100px]"
                  >
                    {isOptimizing ? '⏳' : `🟡 Maintain (${signStatusCounts.dueMaintenance})`}
                  </Button>
                )}
                {jobs.length > 0 && (
                  <Button
                    onClick={handleReportClick}
                    className="flex-1 bg-purple-700 hover:bg-purple-600 text-xs h-7 min-w-[100px]"
                  >
                    🖨️ Report
                  </Button>
                )}
              </div>
            </div>
          )}

          {/* Job Lists by Status */}

          {/* Due for Retrieval */}
          {groupedJobs.dueRetrieval.length > 0 && (
            <JobSection
              title="⏰ Due for Retrieval"
              jobs={groupedJobs.dueRetrieval}
              onEdit={(job) => {
                setEditingJob(job);
                setView('edit');
              }}
              onDelete={handleDeleteJob}
              onArchive={handleArchive}
              onShare={handleShare}
              onMap={handleOpenMap}
              onMarkRetrieved={handleMarkAllRetrieved}
            />
          )}

          {/* Due for Maintenance */}
          {groupedJobs.dueMaintenance.length > 0 && (
            <JobSection
              title="🔧 Due for Maintenance"
              jobs={groupedJobs.dueMaintenance}
              onEdit={(job) => {
                setEditingJob(job);
                setView('edit');
              }}
              onDelete={handleDeleteJob}
              onArchive={handleArchive}
              onShare={handleShare}
              onMap={handleOpenMap}
              onMarkMaintained={handleMarkAllMaintained}
            />
          )}

          {/* TBA */}
          {groupedJobs.tba.length > 0 && (
            <JobSection
              title="⏳ TBA - Awaiting Instruction"
              jobs={groupedJobs.tba}
              onEdit={(job) => {
                setEditingJob(job);
                setView('edit');
              }}
              onDelete={handleDeleteJob}
              onArchive={handleArchive}
              onShare={handleShare}
              onMap={handleOpenMap}
            />
          )}

          {/* Active (not yet due) */}
          {groupedJobs.active.length > 0 && (
            <JobSection
              title="✅ Active - Not Yet Due"
              jobs={groupedJobs.active}
              onEdit={(job) => {
                setEditingJob(job);
                setView('edit');
              }}
              onDelete={handleDeleteJob}
              onArchive={handleArchive}
              onShare={handleShare}
              onMap={handleOpenMap}
              defaultExpanded={false}
            />
          )}

          {/* Retrieved (not archived) */}
          {groupedJobs.retrieved.length > 0 && (
            <JobSection
              title="✓ Retrieved"
              jobs={groupedJobs.retrieved}
              onEdit={(job) => {
                setEditingJob(job);
                setView('edit');
              }}
              onDelete={handleDeleteJob}
              onArchive={handleArchive}
              onShare={handleShare}
              onMap={handleOpenMap}
              defaultExpanded={false}
            />
          )}

          {/* Archived */}
          {groupedJobs.archived.length > 0 && (
            <div className="mt-6">
              <button
                onClick={() => setShowArchived(!showArchived)}
                className="text-gray-500 text-sm flex items-center gap-1"
              >
                <span className={`transition-transform ${showArchived ? 'rotate-90' : ''}`}>›</span>
                📦 Archived ({groupedJobs.archived.length})
              </button>

              {showArchived && (
                <JobSection
                  title=""
                  jobs={groupedJobs.archived}
                  onEdit={(job) => {
                    setEditingJob(job);
                    setView('edit');
                  }}
                  onDelete={handleDeleteJob}
                  onUnarchive={handleUnarchive}
                  onShare={handleShare}
                  defaultExpanded={true}
                />
              )}
            </div>
          )}

          {/* Empty State */}
          {jobs.length === 0 && (
            <div className="text-center py-12 text-gray-500">
              <p className="text-4xl mb-4">🚧</p>
              <p>No AfterCare jobs yet</p>
              <p className="text-sm mt-2">Tap "New Job" to add signage tracking</p>
            </div>
          )}

          {/* Export/Import */}
          {jobs.length > 0 && (
            <div className="mt-6 pt-4 border-t border-gray-700">
              <div className="flex gap-2">
                <Button
                  onClick={() => {
                    const json = exportAllJobs();
                    navigator.clipboard.writeText(json);
                    alert('All jobs exported to clipboard!');
                  }}
                  variant="outline"
                  className="flex-1 border-green-700 text-green-400 bg-green-900/30 text-sm"
                >
                  📤 Export All
                </Button>
                <Button
                  onClick={async () => {
                    const json = await promptDialog.prompt({
                      title: 'Import Jobs',
                      message: 'Paste your exported jobs JSON below:',
                      placeholder: 'Paste JSON here...',
                      multiline: true,
                      confirmLabel: 'Import',
                    });
                    if (json) {
                      const result = importJobs(json, false);
                      if (result.success) {
                        alert(`Imported ${result.count} jobs`);
                        refreshData();
                      } else {
                        alert(`Import failed: ${result.error}`);
                      }
                    }
                  }}
                  variant="outline"
                  className="flex-1 border-blue-700 text-blue-400 bg-blue-900/30 text-sm"
                >
                  📥 Import
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Add Job View */}
      {view === 'add' && (
        <AddJobView
          onBack={() => setView('list')}
          onSave={(job) => {
            refreshData();
            setView('list');
          }}
        />
      )}

      {/* Edit Job View */}
      {view === 'edit' && editingJob && (
        <EditJobView
          job={editingJob}
          onBack={() => {
            setEditingJob(null);
            setView('list');
          }}
          onSave={() => {
            refreshData();
            setView('list');
          }}
        />
      )}

      {/* Presets View */}
      {view === 'presets' && <PresetsView onBack={() => setView('list')} onUpdate={refreshData} />}

      {/* Report Selection Modal */}
      <Dialog open={showReportModal} onOpenChange={setShowReportModal}>
        <DialogContent className="bg-gray-800 text-white border-gray-700 max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-cyan-400">🖨️ Select Report</DialogTitle>
            <DialogDescription className="text-gray-400">
              Choose which report to generate
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {/* Report Type Selection */}
            <div className="space-y-2">
              <label className="text-sm text-gray-300">Report Type</label>
              <div className="space-y-2">
                <button
                  onClick={() => setReportType('status')}
                  className={`w-full p-3 rounded-lg text-left text-sm transition-colors ${
                    reportType === 'status'
                      ? 'bg-cyan-700 text-white'
                      : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                  }`}
                >
                  <span className="font-medium">📊 Status Report</span>
                  <p className="text-xs opacity-75 mt-1">
                    Jobs grouped by status (retrieval, maintenance, active)
                  </p>
                </button>
                <button
                  onClick={() => setReportType('retrieved')}
                  className={`w-full p-3 rounded-lg text-left text-sm transition-colors ${
                    reportType === 'retrieved'
                      ? 'bg-cyan-700 text-white'
                      : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                  }`}
                >
                  <span className="font-medium">✅ Retrieved Signage</span>
                  <p className="text-xs opacity-75 mt-1">
                    All retrieved signage sorted by date (descending)
                  </p>
                </button>
              </div>
            </div>

            {/* Date Range (only for retrieved report) */}
            {reportType === 'retrieved' && (
              <div className="space-y-3 pt-2 border-t border-gray-700">
                <label className="text-sm text-gray-300">Date Range</label>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-gray-400 block mb-1">From</label>
                    <Input
                      type="date"
                      value={reportDateStart}
                      onChange={(e) => setReportDateStart(e.target.value)}
                      className="bg-gray-700 border-gray-600 text-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-gray-400 block mb-1">To</label>
                    <Input
                      type="date"
                      value={reportDateEnd}
                      onChange={(e) => setReportDateEnd(e.target.value)}
                      className="bg-gray-700 border-gray-600 text-white text-sm"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex gap-2 pt-2">
            <Button
              onClick={() => setShowReportModal(false)}
              variant="outline"
              className="flex-1 bg-gray-700 border-gray-600 text-white hover:bg-gray-600"
            >
              Cancel
            </Button>
            <Button onClick={handleExecuteReport} className="flex-1 bg-cyan-700 hover:bg-cyan-600">
              Generate Report
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Default export with Suspense wrapper for useSearchParams
export default function AfterCarePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-900 text-white p-4 max-w-lg mx-auto">
          <div className="text-center py-12">
            <p className="text-gray-400">Loading...</p>
          </div>
        </div>
      }
    >
      <AfterCareContent />
    </Suspense>
  );
}

// ============================================
// JOB SECTION COMPONENT
// ============================================

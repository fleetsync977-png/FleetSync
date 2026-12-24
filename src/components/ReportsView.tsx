import React, {useMemo, useState} from 'react';
import {
  ChevronRight,
  Clock,
  MapPin,
  MessageSquare,
  X,
  FileText,
  CheckCircle2,
  AlertCircle,
  XCircle,
} from 'lucide-react';
import {
  REPORT_STATUSES,
  type FieldReport,
  type ReportStatus,
} from '../types';
import {AuthenticatedImage} from './AuthenticatedImage';

interface ReportsViewProps {
  reports: FieldReport[];
  token: string;
  onNewReport: () => void;
}

export function statusIconAndColor(status: ReportStatus): {icon: React.ReactNode; color: string} {
  switch (status) {
    case 'Resolved':
      return {icon: <CheckCircle2 className="w-4 h-4" />, color: 'text-[#15803D]'};
    case 'Rejected':
      return {icon: <XCircle className="w-4 h-4" />, color: 'text-red-700'};
    case 'In Progress':
    case 'Under Review':
      return {icon: <Clock className="w-4 h-4" />, color: 'text-amber-700'};
    case 'Received':
      return {icon: <CheckCircle2 className="w-4 h-4" />, color: 'text-[#14532D]'};
    default:
      return {icon: <AlertCircle className="w-4 h-4" />, color: 'text-[#526359]'};
  }
}

export const ReportsView: React.FC<ReportsViewProps> = ({reports, token, onNewReport}) => {
  const [filterStatus, setFilterStatus] = useState<string>('ALL');
  const [selected, setSelected] = useState<FieldReport | null>(null);

  const filtered = useMemo(() => {
    if (filterStatus === 'ALL') return reports;
    return reports.filter((r) => r.status === filterStatus);
  }, [reports, filterStatus]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-[#111C16]">My Reports</h2>
          <p className="text-sm text-[#526359] mt-0.5">
            Track submitted field reports, status updates, and management responses.
          </p>
        </div>
        <button
          type="button"
          onClick={onNewReport}
          className="min-h-[44px] px-4 rounded-xl bg-[#14532D] text-white text-sm font-semibold hover:bg-[#0F3F22] transition whitespace-nowrap shrink-0 cursor-pointer"
        >
          New Field Report
        </button>
      </div>

      {/* Status filter bar (interactive segmented controls) */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
        {(['ALL', ...REPORT_STATUSES] as const).map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => setFilterStatus(status)}
            className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
              filterStatus === status
                ? 'bg-[#14532D] text-white'
                : 'bg-[#EBF1EC] text-[#35463D] hover:bg-[#DCE6DE]'
            }`}
          >
            {status === 'ALL' ? 'All Reports' : status}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E8E4] p-10 text-center">
          <FileText className="w-8 h-8 text-[#86998E] mx-auto mb-3" />
          <p className="text-base font-semibold text-[#111C16]">
            {reports.length === 0 ? 'No reports submitted yet' : 'No reports match this status'}
          </p>
          <p className="text-sm text-[#526359] mt-1">
            {reports.length === 0
              ? 'Submit a breakdown, road issue, or feedback report to notify dispatch.'
              : 'Select another status filter above to view all reports.'}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-[#E2E8E4] divide-y divide-[#E2E8E4] overflow-hidden">
          {filtered.map((report) => {
            const st = statusIconAndColor(report.status);
            return (
              <button
                key={report.id}
                type="button"
                onClick={() => setSelected(report)}
                className="w-full text-left px-4 sm:px-5 py-4 hover:bg-[#F8FAF9] active:bg-[#F1F5F2] transition flex items-center justify-between gap-4 cursor-pointer"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-base font-semibold text-[#111C16] truncate">{report.title}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#526359]">
                    <span className="font-mono tabular-nums text-[#35463D]">{report.referenceNumber}</span>
                    <span aria-hidden="true">·</span>
                    <span>{report.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {new Date(report.createdAt).toLocaleDateString()} {new Date(report.createdAt).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'})}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                    <span className={`inline-flex items-center gap-1 font-semibold ${st.color}`}>
                      {st.icon}
                      <span>{report.status}</span>
                    </span>
                    {report.managementResponse && (
                      <span className="inline-flex items-center gap-1 text-[#14532D] font-medium">
                        <MessageSquare className="w-3.5 h-3.5" />
                        <span>Dispatch responded</span>
                      </span>
                    )}
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-[#86998E] shrink-0" />
              </button>
            );
          })}
        </div>
      )}

      {/* Report detail modal */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 backdrop-blur-[2px] p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="report-detail-title"
        >
          <div className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto rounded-t-3xl sm:rounded-2xl bg-white p-5 sm:p-6 shadow-xl border border-[#E2E8E4]">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-mono text-[#14532D] font-semibold tabular-nums">
                  {selected.referenceNumber}
                </p>
                <h3 id="report-detail-title" className="text-lg font-bold text-[#111C16] mt-0.5 leading-snug">
                  {selected.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-[#526359] hover:bg-[#F1F5F2] cursor-pointer shrink-0"
                aria-label="Close report details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#526359]">
              <span className={`inline-flex items-center gap-1 font-semibold ${statusIconAndColor(selected.status).color}`}>
                {statusIconAndColor(selected.status).icon}
                <span>{selected.status}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>{selected.category}</span>
              <span aria-hidden="true">·</span>
              <span>Truck {selected.vehicleNumber}</span>
            </div>

            <div className="mt-5 pt-4 border-t border-[#E2E8E4]">
              <p className="text-xs font-semibold text-[#526359]">Description</p>
              <p className="mt-1.5 text-sm text-[#111C16] whitespace-pre-wrap leading-relaxed">
                {selected.description}
              </p>
            </div>

            {selected.location && (
              <div className="mt-4 flex items-center gap-2 text-xs text-[#35463D] font-mono tabular-nums">
                <MapPin className="w-4 h-4 text-[#14532D] shrink-0" />
                <span>
                  {selected.location.latitude.toFixed(5)}, {selected.location.longitude.toFixed(5)} (±
                  {selected.location.accuracy}m)
                </span>
              </div>
            )}

            {selected.photoFilename && (
              <div className="mt-5">
                <p className="text-xs font-semibold text-[#526359] mb-2">Attached Photo</p>
                <AuthenticatedImage
                  filename={selected.photoFilename}
                  token={token}
                  alt={selected.photoOriginalName || 'Field report attachment'}
                  className="w-full max-h-72 object-cover rounded-xl border border-[#E2E8E4]"
                />
              </div>
            )}

            <div className="mt-5 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] p-4">
              <p className="text-xs font-semibold text-[#14532D] flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Management Response</span>
              </p>
              <p className="mt-1.5 text-sm text-[#111C16] leading-relaxed">
                {selected.managementResponse || 'No response from dispatch yet. You will be notified as soon as an update is posted.'}
              </p>
              {selected.respondedBy && (
                <p className="mt-2 text-xs text-[#35463D]">Responded by {selected.respondedBy}</p>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#526359] tabular-nums">
              <span>Submitted: {new Date(selected.createdAt).toLocaleString()}</span>
              <span>Updated: {new Date(selected.updatedAt).toLocaleString()}</span>
            </div>

            <button
              type="button"
              onClick={() => setSelected(null)}
              className="mt-5 w-full min-h-[48px] rounded-xl bg-[#14532D] text-white text-sm font-semibold hover:bg-[#0F3F22] transition cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  AlertOctagon,
  CheckCircle,
  Clock,
  ArrowUpRight,
  XCircle,
  FileText,
  User,
  ShieldCheck,
} from 'lucide-react';
import { ReportResolutionModal } from './ReportResolutionModal';

interface ReportItem {
  id: string;
  reporter_id?: string;
  reporter?: {
    id: string;
    username: string | null;
    first_name: string | null;
  } | null;
  reporter_username?: string | null;
  content_type: string;
  content_id: string;
  author_id?: string | null;
  content_author?: {
    id: string;
    username: string | null;
    first_name: string | null;
  } | null;
  author_username?: string | null;
  reason: string;
  details: string | null;
  status: string;
  resolved_at: string | null;
  resolved_by?: string | null;
  resolution_notes?: string | null;
  action_taken?: string | null;
  created_at: string;
  snippet_preview?: string | null;
  content_preview?: string | null;
  media_preview?: string | null;
  media_url?: string | null;
}

interface ReportsTableClientProps {
  reports: ReportItem[];
  totalCount: number;
}

export function ReportsTableClient({
  reports,
  totalCount,
}: ReportsTableClientProps) {
  const [selectedReport, setSelectedReport] = useState<ReportItem | null>(null);

  return (
    <div className="space-y-4">
      {reports.length === 0 ? (
        <div className="bg-[#141C25] border border-[#25313D] rounded-xl p-12 text-center">
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto mb-3 text-emerald-400">
            <ShieldCheck size={22} />
          </div>
          <h3 className="text-sm font-semibold text-white">Queue Clear</h3>
          <p className="text-xs text-slate-400 max-w-sm mx-auto mt-1">
            No content reports currently pending review. All submissions are in good standing.
          </p>
        </div>
      ) : (
        <div className="bg-[#141C25] border border-[#25313D] rounded-xl overflow-hidden divide-y divide-[#25313D]/60">
          {reports.map((rep) => {
            const reporterUsername = rep.reporter?.username || rep.reporter_username || 'anonymous';
            const authorUsername = rep.content_author?.username || rep.author_username;
            const authorId = rep.content_author?.id || rep.author_id;
            const previewText = rep.snippet_preview || rep.content_preview;

            return (
              <div
                key={rep.id}
                className="p-4 hover:bg-[#18222d] transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
              >
                {/* Details */}
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-[#25313D] text-slate-300 font-bold">
                      {rep.content_type}
                    </span>

                    {/* Status badge */}
                    {rep.status === 'resolved' ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 flex items-center gap-1">
                        <CheckCircle size={10} />
                        Resolved
                      </span>
                    ) : rep.status === 'investigating' ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/30 flex items-center gap-1">
                        <Clock size={10} />
                        Investigating
                      </span>
                    ) : rep.status === 'dismissed' ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-500/10 text-slate-400 border border-slate-500/30 flex items-center gap-1">
                        <XCircle size={10} />
                        Dismissed
                      </span>
                    ) : rep.status === 'escalated' ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-red-500/10 text-red-400 border border-red-500/30 flex items-center gap-1">
                        <ArrowUpRight size={10} />
                        Escalated
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-red-500/20 text-red-400 border border-red-500/40 flex items-center gap-1">
                        <AlertOctagon size={10} />
                        Pending Review
                      </span>
                    )}

                    <span className="text-[11px] text-slate-400">
                      Reported by @{reporterUsername}
                    </span>
                    <span className="text-[11px] text-slate-600">•</span>
                    <span className="text-[11px] text-slate-400">
                      {new Date(rep.created_at).toLocaleString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>

                  {/* Reason & Content Preview */}
                  <div className="text-xs">
                    <span className="font-semibold text-amber-400">
                      Reason: {rep.reason}
                    </span>
                    {rep.details && (
                      <span className="text-slate-300 ml-1.5 italic">
                        — "{rep.details}"
                      </span>
                    )}
                  </div>

                  {previewText && (
                    <div className="bg-[#090D12] border border-[#25313D]/60 rounded-lg p-2 text-xs text-slate-300">
                      <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block mb-0.5">
                        Reported Content Snippet:
                      </span>
                      <p className="line-clamp-2 italic">"{previewText}"</p>
                    </div>
                  )}

                  {authorUsername && (
                    <div className="text-[11px] text-slate-400 flex items-center gap-1">
                      <span>Author:</span>
                      <Link
                        href={`/users/${authorId}`}
                        className="text-[#D7A75C] hover:underline"
                      >
                        @{authorUsername}
                      </Link>
                    </div>
                  )}

                  {rep.action_taken && (
                    <div className="text-[11px] text-emerald-400 font-mono">
                      Action Taken: {rep.action_taken}
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                  {rep.content_type === 'post' && (
                    <Link
                      href={`/content/posts/${rep.content_id}`}
                      className="px-2.5 py-1.5 bg-[#090D12] border border-[#25313D] hover:border-[#D7A75C]/50 text-slate-300 hover:text-white rounded-lg text-xs font-medium flex items-center gap-1 transition-colors"
                    >
                      <FileText size={13} />
                      <span>Inspect Post</span>
                    </Link>
                  )}

                  <button
                    onClick={() => setSelectedReport(rep)}
                    className="px-3 py-1.5 bg-[#D7A75C] hover:bg-[#e0b571] text-[#090D12] rounded-lg text-xs font-semibold transition-colors"
                  >
                    Process Report
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {selectedReport && (
        <ReportResolutionModal
          report={{
            id: selectedReport.id,
            content_type: selectedReport.content_type,
            content_id: selectedReport.content_id,
            reason: selectedReport.reason,
            details: selectedReport.details,
            reporter_username:
              selectedReport.reporter?.username || selectedReport.reporter_username || null,
            status: selectedReport.status,
          }}
          onClose={() => setSelectedReport(null)}
          onSuccess={() => {
            window.location.reload();
          }}
        />
      )}
    </div>
  );
}

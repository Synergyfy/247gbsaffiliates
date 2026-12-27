'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  foundationalProgrammeApi,
  type FoundationalEnrolmentRow,
  type FoundationalSubmissionItem,
} from '@/services/foundationalProgramme';
import { useAuthStore } from '@/store/useAuthStore';

const STATUS_OPTIONS = [
  '',
  'ACTIVE',
  'ENROLLED',
  'PAUSED',
  'AWAITING_FINAL_REVIEW',
  'COMPLETED',
  'EXPIRED',
  'WITHDRAWN',
] as const;

function errorText(err: any, fallback: string) {
  if (err?.response?.data?.code === 'FEATURE_DISABLED') {
    return 'Foundational Access Programme is currently disabled on Central Hub. Ask an administrator to enable FOUNDATIONAL_PROGRAMME_ENABLED.';
  }
  const raw = err?.response?.data?.message;
  if (Array.isArray(raw)) return raw.join('; ');
  if (raw) return String(raw);
  return err?.message || fallback;
}

export default function AccountManagerFoundationalWorkspace({
  canFinalReview,
}: {
  canFinalReview?: boolean;
} = {}) {
  const { user } = useAuthStore();
  const isAccountManager =
    canFinalReview ??
    String(user?.role ?? '').replace(/-/g, '_').toUpperCase() === 'ACCOUNT_MANAGER';
  const [tab, setTab] = useState<'enrolments' | 'reviews'>('enrolments');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [enrolments, setEnrolments] = useState<FoundationalEnrolmentRow[]>([]);
  const [enrolmentsTotal, setEnrolmentsTotal] = useState(0);
  const [submissions, setSubmissions] = useState<FoundationalSubmissionItem[]>([]);
  const [submissionsTotal, setSubmissionsTotal] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ ok?: string; err?: string } | null>(null);

  const [verifyNotes, setVerifyNotes] = useState('');
  const [finalNotes, setFinalNotes] = useState('');
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [enrolRes, subRes] = await Promise.all([
        foundationalProgrammeApi.listEnrolments({
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
        }),
        foundationalProgrammeApi.listSubmissions(),
      ]);
      setEnrolments(enrolRes?.data ?? []);
      setEnrolmentsTotal(enrolRes?.total ?? 0);
      setSubmissions(subRes?.data ?? []);
      setSubmissionsTotal(subRes?.total ?? 0);
    } catch (err) {
      setFeedback({ err: errorText(err, 'Could not load Foundational Access enrolments.') });
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  const loadDetail = useCallback(async (id: string) => {
    setDetailLoading(true);
    try {
      const res = await foundationalProgrammeApi.getEnrolment(id);
      setDetail(res?.data ?? null);
    } catch (err) {
      setFeedback({ err: errorText(err, 'Could not load enrolment details.') });
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    if (selectedId) {
      void loadDetail(selectedId);
    } else {
      setDetail(null);
    }
  }, [selectedId, loadDetail]);

  const runAction = async (key: string, fn: () => Promise<unknown>, okMsg: string) => {
    setBusyKey(key);
    setFeedback(null);
    try {
      await fn();
      setFeedback({ ok: okMsg });
      await loadData();
      if (selectedId) await loadDetail(selectedId);
    } catch (err) {
      setFeedback({ err: errorText(err, 'Action failed.') });
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-primary">
            Central Hub · M2M Service Mesh
          </p>
          <h1 className="text-2xl font-bold text-text-main mt-0.5">
            Foundational Access Programme
          </h1>
          <p className="text-sm text-text-secondary mt-1">
            {isAccountManager
              ? 'Monitor your assigned businesses, verify external activities (webinars, forms, campaigns), review submissions, and complete final reviews.'
              : 'Monitor your assigned businesses, verify external activities (webinars, forms, campaigns), and review submissions awaiting verification.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-text-main self-start sm:self-auto"
        >
          <span className="material-symbols-outlined text-base">refresh</span>
          Refresh
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab('enrolments')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition-all ${
            tab === 'enrolments'
              ? 'bg-primary text-white border-primary'
              : 'bg-white text-text-secondary border-slate-200 hover:bg-slate-50'
          }`}
        >
          <span className="material-symbols-outlined text-base">groups</span>
          Assigned Businesses ({enrolmentsTotal})
        </button>
        <button
          type="button"
          onClick={() => setTab('reviews')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition-all ${
            tab === 'reviews'
              ? 'bg-primary text-white border-primary'
              : 'bg-white text-text-secondary border-slate-200 hover:bg-slate-50'
          }`}
        >
          <span className="material-symbols-outlined text-base">fact_check</span>
          Verification Queue ({submissionsTotal})
        </button>
      </div>

      {feedback?.err && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {feedback.err}
        </div>
      )}
      {feedback?.ok && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-700">
          {feedback.ok}
        </div>
      )}

      {tab === 'enrolments' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div
            className={`bg-white rounded-2xl border border-slate-200 overflow-hidden ${
              selectedId ? 'lg:col-span-5' : 'lg:col-span-12'
            }`}
          >
            <div className="p-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search business…"
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-slate-50 focus:bg-white outline-none"
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold bg-white"
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s || 'ALL'} value={s}>
                    {s ? s.replaceAll('_', ' ') : 'All statuses'}
                  </option>
                ))}
              </select>
            </div>

            {loading ? (
              <div className="py-12 text-center text-xs text-slate-400">
                Loading assigned businesses…
              </div>
            ) : enrolments.length === 0 ? (
              <div className="py-12 px-6 text-center text-xs text-slate-500">
                No Foundational Access Programme enrolments are assigned to you yet.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {enrolments.map((row) => (
                  <button
                    key={row.id}
                    type="button"
                    onClick={() => setSelectedId(row.id)}
                    className={`w-full text-left p-4 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors ${
                      selectedId === row.id ? 'bg-primary/5 border-l-4 border-l-primary' : ''
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-text-main truncate">
                        {row.business?.businessName || 'Business'} · {row.optionName}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {row.status.replaceAll('_', ' ')} · {row.progressPercent}% ({row.mandatoryCompleted}/{row.mandatoryTotal} required)
                        {row.awaitingVerificationCount > 0 && (
                          <span className="ml-1.5 text-primary font-bold">
                            · {row.awaitingVerificationCount} awaiting review
                          </span>
                        )}
                      </p>
                    </div>
                    <span className="text-xs font-bold text-primary shrink-0">Open →</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {selectedId && (
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 space-y-5 text-xs">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-text-main">
                    {detail?.business?.businessName || 'Enrolment detail'}
                  </h2>
                  {detail && (
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {detail.programmeName} ({detail.optionName}) · {detail.status.replaceAll('_', ' ')} ·{' '}
                      {detail.progressPercent}% complete
                      {detail.endsAt ? ` · ends ${new Date(detail.endsAt).toLocaleDateString()}` : ''}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="text-slate-400 hover:text-slate-700 font-bold"
                >
                  Close
                </button>
              </div>

              {detailLoading || !detail ? (
                <div className="py-10 text-center text-slate-400">Loading details…</div>
              ) : (
                <>
                  {/* Final Review Panel (Account Managers only) */}
                  {detail.status === 'AWAITING_FINAL_REVIEW' && isAccountManager && (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-2.5">
                      <p className="font-bold text-amber-900">Final review required</p>
                      <input
                        value={finalNotes}
                        onChange={(e) => setFinalNotes(e.target.value)}
                        placeholder="Add review notes or requested changes…"
                        className="w-full px-3 py-2 rounded-lg border border-amber-200 bg-white"
                      />
                      <div className="flex flex-wrap gap-2">
                        {(['APPROVED', 'CHANGES_REQUESTED', 'REFERRED'] as const).map((dec) => (
                          <button
                            key={dec}
                            type="button"
                            disabled={busyKey === `final-${dec}`}
                            onClick={() =>
                              void runAction(
                                `final-${dec}`,
                                () =>
                                  foundationalProgrammeApi.finalReview(detail.id, {
                                    decision: dec,
                                    notes: finalNotes.trim() || undefined,
                                    ...(dec === 'CHANGES_REQUESTED'
                                      ? { requestedChanges: finalNotes.trim() || undefined }
                                      : {}),
                                  }),
                                `Final review marked ${dec.replaceAll('_', ' ')}.`,
                              )
                            }
                            className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-50"
                          >
                            {dec.replaceAll('_', ' ')}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Activities + Manual External Verification */}
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-bold text-text-main">
                        Activities ({(detail.activities ?? []).length})
                      </h3>
                      <input
                        value={verifyNotes}
                        onChange={(e) => setVerifyNotes(e.target.value)}
                        placeholder="Verification note (e.g. Verified Zoom attendance)"
                        className="px-3 py-1.5 rounded-lg border border-slate-200 w-64"
                      />
                    </div>
                    <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl max-h-72 overflow-y-auto">
                      {(detail.activities ?? []).map((row: any) => (
                        <div
                          key={row.id}
                          className="p-3 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <p className="font-bold text-text-main truncate">
                              {row.activity?.title}
                            </p>
                            <p className="text-[11px] text-slate-500">
                              {row.activity?.activityType?.replaceAll('_', ' ')} ·{' '}
                              {row.activity?.deliveryLocation} ·{' '}
                              <span className="font-semibold">{row.status}</span>
                            </p>
                          </div>
                          {(detail.status === 'ACTIVE' ||
                            detail.status === 'AWAITING_FINAL_REVIEW') &&
                            row.status !== 'COMPLETED' &&
                            row.status !== 'EXEMPTED' &&
                            row.status !== 'LOCKED' &&
                            row.status !== 'CANCELLED' && (
                              <button
                                type="button"
                                disabled={busyKey === `verify-${row.activityId}`}
                                onClick={() =>
                                  void runAction(
                                    `verify-${row.activityId}`,
                                    () =>
                                      foundationalProgrammeApi.verifyActivity(
                                        detail.id,
                                        row.activityId,
                                        verifyNotes.trim() || undefined,
                                      ),
                                    'Activity verified as complete.',
                                  )
                                }
                                className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold shrink-0 disabled:opacity-50"
                              >
                                Verify complete
                              </button>
                            )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Progression Recommendations */}
                  {(detail.progressionResults ?? []).length > 0 && (
                    <div className="space-y-2">
                      <h3 className="font-bold text-text-main">Recommended Next Steps</h3>
                      {detail.progressionResults.map((rec: any) => (
                        <div
                          key={rec.id}
                          className="rounded-xl border border-slate-100 bg-slate-50 p-3 flex items-center justify-between gap-3"
                        >
                          <div>
                            <p className="font-bold text-text-main">
                              {String(rec.outcomeType).replaceAll('_', ' ')} ·{' '}
                              <span className="text-primary">{rec.status}</span>
                            </p>
                            {rec.message && (
                              <p className="text-[11px] text-slate-500 mt-0.5">{rec.message}</p>
                            )}
                          </div>
                          {rec.status === 'PENDING_REVIEW' && isAccountManager && (
                            <div className="flex gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={busyKey === `rec-app-${rec.id}`}
                                onClick={() =>
                                  void runAction(
                                    `rec-app-${rec.id}`,
                                    () =>
                                      foundationalProgrammeApi.decideRecommendation(
                                        detail.id,
                                        rec.id,
                                        'APPROVED',
                                      ),
                                    'Recommendation approved.',
                                  )
                                }
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold disabled:opacity-50"
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                disabled={busyKey === `rec-dis-${rec.id}`}
                                onClick={() =>
                                  void runAction(
                                    `rec-dis-${rec.id}`,
                                    () =>
                                      foundationalProgrammeApi.decideRecommendation(
                                        detail.id,
                                        rec.id,
                                        'DISMISSED',
                                      ),
                                    'Recommendation dismissed.',
                                  )
                                }
                                className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white font-bold text-slate-700 disabled:opacity-50"
                              >
                                Dismiss
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'reviews' && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden text-xs">
          <div className="p-4 border-b border-slate-100">
            <h2 className="text-sm font-bold text-text-main">Submissions Awaiting Verification</h2>
            <p className="text-[11px] text-slate-500">
              {submissionsTotal} pending review across your assigned businesses
            </p>
          </div>
          {loading ? (
            <div className="py-12 text-center text-slate-400">Loading review queue…</div>
          ) : submissions.length === 0 ? (
            <div className="py-12 text-center text-slate-500">
              Nothing awaiting verification right now.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {submissions.map((sub) => (
                <div key={sub.id} className="p-4 space-y-3">
                  <div>
                    <p className="text-sm font-bold text-text-main">
                      {sub.enrolmentActivity?.activity?.title || 'Activity'} ·{' '}
                      {sub.enrolment?.business?.businessName || 'Business'}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Attempt {sub.attemptNumber} · submitted{' '}
                      {new Date(sub.submittedAt).toLocaleString()}
                      {sub.externalReference ? ` · Ref: ${sub.externalReference}` : ''}
                    </p>
                  </div>

                  {sub.answers &&
                    typeof sub.answers === 'object' &&
                    Object.keys(sub.answers).length > 0 && (
                      <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-1">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Submitted answers
                        </p>
                        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1">
                          {Object.entries(sub.answers).map(([k, v]) => (
                            <div key={k} className="min-w-0">
                              <dt className="font-mono text-[10px] text-slate-500 truncate">{k}</dt>
                              <dd className="font-semibold text-text-main break-words">
                                {Array.isArray(v)
                                  ? v.join(', ')
                                  : typeof v === 'boolean'
                                    ? v
                                      ? 'Yes'
                                      : 'No'
                                    : String(v ?? '—')}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      </div>
                    )}

                  {sub.textResponse && (
                    <p className="rounded-lg bg-slate-50 p-3 text-slate-700">{sub.textResponse}</p>
                  )}

                  {((Array.isArray(sub.evidenceUrls) && sub.evidenceUrls.length > 0) ||
                    (Array.isArray(sub.attachmentsMeta) && sub.attachmentsMeta.length > 0)) && (
                    <div className="flex flex-wrap gap-2">
                      {(sub.evidenceUrls ?? []).map((url, idx) => (
                        <a
                          key={url}
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 font-semibold hover:underline"
                        >
                          View evidence #{idx + 1}
                        </a>
                      ))}
                      {(sub.attachmentsMeta ?? [])
                        .filter((att) => Boolean(att?.url) && !(sub.evidenceUrls ?? []).includes(att.url!))
                        .map((att, idx) => (
                          <a
                            key={att.url}
                            href={att.url}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 font-semibold hover:underline"
                          >
                            {att.name || `Attachment #${idx + 1}`}
                          </a>
                        ))}
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      value={reviewNotes[sub.id] ?? ''}
                      onChange={(e) =>
                        setReviewNotes((prev) => ({ ...prev, [sub.id]: e.target.value }))
                      }
                      placeholder="Reviewer notes (required for changes requested / reject)…"
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white outline-none"
                    />
                    <div className="flex flex-wrap gap-1.5 shrink-0">
                      {(['APPROVED', 'CHANGES_REQUESTED', 'REJECTED'] as const).map((decision) => (
                        <button
                          key={decision}
                          type="button"
                          disabled={busyKey === `sub-${sub.id}-${decision}`}
                          onClick={() => {
                            const note = (reviewNotes[sub.id] ?? '').trim();
                            if (
                              (decision === 'CHANGES_REQUESTED' || decision === 'REJECTED') &&
                              !note
                            ) {
                              setFeedback({
                                err: 'Enter feedback notes before requesting changes or rejecting.',
                              });
                              return;
                            }
                            void runAction(
                              `sub-${sub.id}-${decision}`,
                              async () => {
                                await foundationalProgrammeApi.reviewSubmission(sub.id, {
                                  decision,
                                  ...(note ? { notes: note } : {}),
                                });
                                setReviewNotes((prev) => ({ ...prev, [sub.id]: '' }));
                              },
                              `Submission ${decision.toLowerCase().replaceAll('_', ' ')}.`,
                            );
                          }}
                          className={`px-3 py-1.5 rounded-lg font-bold border disabled:opacity-50 ${
                            decision === 'APPROVED'
                              ? 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                              : decision === 'REJECTED'
                                ? 'border-red-200 text-red-600 hover:bg-red-50'
                                : 'border-amber-200 text-amber-700 hover:bg-amber-50'
                          }`}
                        >
                          {decision === 'APPROVED'
                            ? 'Approve'
                            : decision === 'REJECTED'
                              ? 'Reject'
                              : 'Request changes'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

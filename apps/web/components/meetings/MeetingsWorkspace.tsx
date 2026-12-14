'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  useMeetings,
  useMeetingSummary,
  useMeetingsProfile,
  type Meeting,
} from '@/hooks/useMeetings';
import { useAuthStore } from '@/store/useAuthStore';
import { formatMeetingTimeRange } from '@/lib/meetingTime';
import {
  isHttpMeetingUrl,
  isTerminalMeetingStatus,
  MeetingStatusBadge,
  meetingCounterpartyNames,
  meetingNeedsMyAction,
} from './MeetingStatusBadge';
import ScheduleMeetingModal from './ScheduleMeetingModal';
import MeetingDetailsModal from './MeetingDetailsModal';
import ConvertMeetingToTaskModal from './ConvertMeetingToTaskModal';

type FilterTab = 'all' | 'needs_action' | 'upcoming' | 'pending' | 'completed' | 'closed';

const FILTER_TABS: Array<{ key: FilterTab; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'needs_action', label: 'Needs my response' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'pending', label: 'Pending' },
  { key: 'completed', label: 'Completed' },
  { key: 'closed', label: 'Cancelled / declined' },
];

function SummaryCard({
  label,
  value,
  icon,
  tone,
}: {
  label: string;
  value: string | number;
  icon: string;
  tone: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
        <div className={`flex size-8 items-center justify-center rounded-lg ${tone}`}>
          <span className="material-symbols-outlined !text-base">{icon}</span>
        </div>
      </div>
      <p className="mt-2 text-2xl font-semibold text-slate-950">{value}</p>
    </div>
  );
}

function MeetingCard({
  meeting,
  currentUserId,
  onOpen,
}: {
  meeting: Meeting;
  currentUserId?: string | null;
  onOpen: (meeting: Meeting) => void;
}) {
  const needsAction = meetingNeedsMyAction(meeting, currentUserId);
  const otherNames = meetingCounterpartyNames(meeting, currentUserId);
  return (
    <article
      className="cursor-pointer rounded-xl border border-slate-200 bg-white p-4 transition-shadow hover:shadow-sm sm:p-5"
      onClick={() => onOpen(meeting)}
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') onOpen(meeting);
      }}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="break-words text-sm font-bold text-slate-950">{meeting.title}</h3>
            <MeetingStatusBadge status={meeting.status} />
            {meeting.reserveSlot && !isTerminalMeetingStatus(meeting.status) && (
              <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-blue-800">
                Reserved
              </span>
            )}
            {meeting.convertedTaskId && (
              <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-indigo-800">
                Converted to task
              </span>
            )}
            {needsAction && (
              <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800">
                Action needed
              </span>
            )}
          </div>
          <p className="mt-1 text-xs font-medium text-slate-500">
            With {otherNames || 'participants'}
            {meeting.business ? ` · ${meeting.business.businessName}` : ''}
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {isHttpMeetingUrl(meeting.meetingUrl) && (
            <a
              href={meeting.meetingUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(event) => event.stopPropagation()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <span className="material-symbols-outlined !text-sm">videocam</span>
              Join
            </a>
          )}
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onOpen(meeting);
            }}
            className="rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            {needsAction ? 'Respond' : 'Manage'}
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <span className="material-symbols-outlined !text-base text-slate-400">calendar_month</span>
          {formatMeetingTimeRange(meeting.startAt, meeting.endAt, meeting.timezone)}
        </span>
        <span className="text-slate-400">{meeting.timezone}</span>
      </div>

      {meeting.pendingReschedule && (
        <div className="mt-3 rounded-lg border border-purple-200 bg-purple-50/70 px-3 py-2 text-xs text-purple-900">
          <span className="font-bold">New time proposed:</span>{' '}
          {formatMeetingTimeRange(
            meeting.pendingReschedule.proposedStartAt,
            meeting.pendingReschedule.proposedEndAt,
            meeting.timezone,
          )}
          {meeting.pendingReschedule.reason ? ` — ${meeting.pendingReschedule.reason}` : ''}
        </div>
      )}

      {meeting.description && (
        <p className="mt-2 line-clamp-2 text-xs text-slate-500">{meeting.description}</p>
      )}
    </article>
  );
}

export default function MeetingsWorkspace({
  role,
}: {
  role: 'Account Manager' | 'Consultant';
}) {
  const { user } = useAuthStore();
  const profileQuery = useMeetingsProfile();
  const [tab, setTab] = useState<FilterTab>('all');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [selectedMeeting, setSelectedMeeting] = useState<Meeting | null>(null);
  const [convertMeeting, setConvertMeeting] = useState<Meeting | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const meetingsQuery = useMeetings({ limit: 100, search: search || undefined });
  const summaryQuery = useMeetingSummary();

  const profileCentralId = profileQuery.data?.mcomUserId;
  const currentUserId =
    summaryQuery.data?.actorUserId ??
    (typeof profileCentralId === 'string' ? profileCentralId : null) ??
    user?.mcomUserId ??
    null;

  const meetings = meetingsQuery.data?.items ?? [];
  const summary = summaryQuery.data;

  const counts = useMemo(() => {
    const now = Date.now();
    return {
      all: meetings.length,
      needs_action: meetings.filter((m) => meetingNeedsMyAction(m, currentUserId)).length,
      upcoming: meetings.filter(
        (m) =>
          !isTerminalMeetingStatus(m.status) && new Date(m.startAt).getTime() >= now - 60_000,
      ).length,
      pending: meetings.filter(
        (m) => m.status === 'PENDING' || m.status === 'RESCHEDULE_PENDING',
      ).length,
      completed: meetings.filter((m) => m.status === 'COMPLETED').length,
      closed: meetings.filter((m) => m.status === 'CANCELLED' || m.status === 'REJECTED').length,
    };
  }, [meetings, currentUserId]);

  const filtered = useMemo(() => {
    const now = Date.now();
    return meetings.filter((meeting) => {
      switch (tab) {
        case 'needs_action':
          return meetingNeedsMyAction(meeting, currentUserId);
        case 'upcoming':
          return (
            !isTerminalMeetingStatus(meeting.status) &&
            new Date(meeting.startAt).getTime() >= now - 60_000
          );
        case 'pending':
          return meeting.status === 'PENDING' || meeting.status === 'RESCHEDULE_PENDING';
        case 'completed':
          return meeting.status === 'COMPLETED';
        case 'closed':
          return meeting.status === 'CANCELLED' || meeting.status === 'REJECTED';
        default:
          return true;
      }
    });
  }, [meetings, tab, currentUserId]);

  return (
    <div className="mx-auto w-full max-w-[1500px] space-y-4 px-3 py-4 sm:px-5 lg:px-7">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-blue-700">
            {role} workspace
          </p>
          <h1 className="mt-0.5 text-xl font-semibold text-slate-950 sm:text-2xl">Meetings</h1>
          <p className="mt-1 text-xs text-slate-600 sm:text-sm">
            Schedule meetings with businesses, {role === 'Account Manager' ? 'consultants' : 'account managers'},
            and manage invitations, postponements and follow-ups.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setScheduleOpen(true)}
          className="inline-flex w-full items-center justify-center gap-2 self-start rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs transition-all hover:bg-blue-700 sm:w-auto"
        >
          <span className="material-symbols-outlined !text-base">calendar_add_on</span>
          Schedule meeting
        </button>
      </header>

      {!profileQuery.isLoading && !currentUserId && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs font-medium text-amber-900">
          Your account is not linked to Central Hub yet. Sign in through Central Hub SSO to load and
          manage meetings.
        </div>
      )}

      {notice && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/80 p-3 text-xs text-emerald-900">
          <p className="font-medium">{notice}</p>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-emerald-700 hover:text-emerald-900"
            aria-label="Dismiss"
          >
            <span className="material-symbols-outlined !text-base">close</span>
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <SummaryCard
          label="Needs my response"
          value={summary?.needsResponse ?? counts.needs_action}
          icon="mark_email_unread"
          tone="bg-amber-50 text-amber-700"
        />
        <SummaryCard
          label="Upcoming"
          value={summary?.upcoming ?? counts.upcoming}
          icon="event_upcoming"
          tone="bg-blue-50 text-blue-700"
        />
        <SummaryCard
          label="Awaiting response"
          value={(summary?.counts?.PENDING ?? 0) + (summary?.counts?.RESCHEDULE_PENDING ?? 0)}
          icon="hourglass_top"
          tone="bg-purple-50 text-purple-700"
        />
        <SummaryCard
          label="Completed"
          value={summary?.counts?.COMPLETED ?? counts.completed}
          icon="task_alt"
          tone="bg-emerald-50 text-emerald-700"
        />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs font-semibold sm:pb-0">
          {FILTER_TABS.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 transition-colors ${
                tab === item.key
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              {item.label}
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                  tab === item.key ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {counts[item.key]}
              </span>
            </button>
          ))}
        </div>
        <div className="relative sm:w-64">
          <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 !text-base text-slate-400">
            search
          </span>
          <input
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search meeting titles..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-xs text-slate-800 outline-none focus:border-blue-500 sm:text-sm"
          />
        </div>
      </div>

      {meetingsQuery.isLoading ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-500">
          <span className="mr-2 inline-block size-4 animate-spin rounded-full border-2 border-blue-200 border-b-blue-600 align-middle" />
          Loading meetings…
        </div>
      ) : meetingsQuery.isError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
          <p className="text-sm font-semibold text-red-800">Meetings could not be loaded.</p>
          <p className="mt-1 text-xs text-red-700">
            {(meetingsQuery.error as any)?.response?.data?.message ||
              (meetingsQuery.error as Error)?.message ||
              'Please try again.'}
          </p>
          <button
            type="button"
            onClick={() => void meetingsQuery.refetch()}
            className="mt-3 rounded-lg border border-red-200 bg-white px-4 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
          >
            Retry
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
          <span className="material-symbols-outlined text-4xl text-slate-300">calendar_month</span>
          <h2 className="mt-2 text-sm font-semibold text-slate-800">
            {meetings.length === 0 ? 'No meetings yet' : 'No meetings match this filter'}
          </h2>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
            {meetings.length === 0
              ? 'Schedule a meeting with a business, consultant or account manager to get started.'
              : 'Try another status filter or clear your search.'}
          </p>
          {meetings.length === 0 && (
            <button
              type="button"
              onClick={() => setScheduleOpen(true)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <span className="material-symbols-outlined !text-base">calendar_add_on</span>
              Schedule your first meeting
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((meeting) => (
            <MeetingCard
              key={meeting.id}
              meeting={meeting}
              currentUserId={currentUserId}
              onOpen={setSelectedMeeting}
            />
          ))}
        </div>
      )}

      <p className="text-[11px] font-medium text-slate-400">
        Showing {filtered.length} meeting{filtered.length === 1 ? '' : 's'}
        {meetingsQuery.data?.meta?.total ? ` of ${meetingsQuery.data.meta.total}` : ''}.
      </p>

      <ScheduleMeetingModal
        isOpen={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        onCreated={(meeting) => {
          setNotice(`Meeting invitation "${meeting.title}" has been sent.`);
          setTab('all');
        }}
      />

      <MeetingDetailsModal
        isOpen={Boolean(selectedMeeting)}
        meeting={selectedMeeting}
        currentUserId={currentUserId}
        onClose={() => setSelectedMeeting(null)}
        onConvert={(meeting) => setConvertMeeting(meeting)}
      />

      <ConvertMeetingToTaskModal
        meeting={convertMeeting}
        isOpen={Boolean(convertMeeting)}
        onClose={() => setConvertMeeting(null)}
        onSuccess={(taskId) => {
          setNotice('Meeting converted into a billable task.');
          setSelectedMeeting(null);
          setConvertMeeting(null);
          if (taskId) {
            // Keep the user on the meetings list; the task is available in Tasks.
          }
        }}
      />
    </div>
  );
}

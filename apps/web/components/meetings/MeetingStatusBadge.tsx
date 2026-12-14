import type { Meeting, MeetingStatus } from '@/hooks/useMeetings';

const STATUS_META: Record<MeetingStatus, { label: string; className: string }> = {
  PENDING: {
    label: 'Awaiting response',
    className: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  ACCEPTED: {
    label: 'Accepted',
    className: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  RESCHEDULE_PENDING: {
    label: 'New time proposed',
    className: 'border-purple-200 bg-purple-50 text-purple-800',
  },
  COMPLETED: {
    label: 'Completed',
    className: 'border-blue-200 bg-blue-50 text-blue-800',
  },
  CANCELLED: {
    label: 'Cancelled',
    className: 'border-slate-200 bg-slate-100 text-slate-600',
  },
  REJECTED: {
    label: 'Declined',
    className: 'border-red-200 bg-red-50 text-red-700',
  },
};

export function isTerminalMeetingStatus(status: MeetingStatus): boolean {
  return status === 'COMPLETED' || status === 'CANCELLED' || status === 'REJECTED';
}

export function MeetingStatusBadge({ status }: { status: MeetingStatus }) {
  const meta = STATUS_META[status] ?? STATUS_META.PENDING;
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${meta.className}`}
    >
      {meta.label}
    </span>
  );
}

export function meetingNeedsMyAction(
  meeting: Meeting,
  currentUserId?: string | null,
): boolean {
  if (!currentUserId) return false;
  if (meeting.status === 'PENDING') {
    return meeting.createdByUserId !== currentUserId;
  }
  if (meeting.status === 'RESCHEDULE_PENDING' && meeting.pendingReschedule) {
    return meeting.pendingReschedule.proposedByUserId !== currentUserId;
  }
  return false;
}

export function meetingCounterpartyNames(
  meeting: Meeting,
  currentUserId?: string | null,
): string {
  const others = currentUserId
    ? meeting.participants.filter((p) => p.userId !== currentUserId)
    : [];
  if (others.length > 0) return others.map((p) => p.name).join(', ');
  return meeting.participants.map((p) => p.name).join(', ');
}

export function meetingParticipantRoleLabel(role: string): string {
  switch (role) {
    case 'BUSINESS_OWNER':
      return 'Business owner';
    case 'ACCOUNT_MANAGER':
      return 'Account manager';
    case 'CONSULTANT':
      return 'Consultant';
    default:
      return role;
  }
}

export function isHttpMeetingUrl(value?: string | null): value is string {
  if (!value) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

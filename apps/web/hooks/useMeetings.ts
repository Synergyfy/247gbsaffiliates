'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import apiClient from '@/lib/apiClient';

export type MeetingType =
  | 'BUSINESS_ACCOUNT_MANAGER'
  | 'BUSINESS_CONSULTANT'
  | 'ACCOUNT_MANAGER_CONSULTANT';

export type MeetingStatus =
  | 'PENDING'
  | 'ACCEPTED'
  | 'RESCHEDULE_PENDING'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'REJECTED';

export type MeetingParticipantRole =
  | 'BUSINESS_OWNER'
  | 'ACCOUNT_MANAGER'
  | 'CONSULTANT';

export type MeetingCounterpartyType =
  | 'ACCOUNT_MANAGER'
  | 'CONSULTANT'
  | 'BUSINESS';

export interface MeetingParticipant {
  userId: string;
  role: MeetingParticipantRole;
  name: string;
  email: string;
}

export interface MeetingRescheduleProposal {
  id: string;
  proposedByUserId: string;
  proposedBy: { userId: string; name: string; role: MeetingParticipantRole } | null;
  proposedStartAt: string;
  proposedEndAt: string;
  proposedMeetingUrl: string | null;
  reason: string | null;
  reserveSlot: boolean;
  previousStatus?: MeetingStatus;
  status?: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'SUPERSEDED';
  respondedByUserId?: string | null;
  responseReason?: string | null;
  respondedAt?: string | null;
  createdAt: string;
}

export interface MeetingEvent {
  id: string;
  type: string;
  actorUserId: string;
  actor: { userId: string; name?: string; role?: MeetingParticipantRole } | null;
  reason: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
}

export interface Meeting {
  id: string;
  type: MeetingType;
  status: MeetingStatus;
  title: string;
  description: string | null;
  meetingUrl: string | null;
  startAt: string;
  endAt: string;
  timezone: string;
  reserveSlot: boolean;
  business: { id: string; businessName: string } | null;
  createdByUserId: string;
  participants: MeetingParticipant[];
  pendingReschedule: MeetingRescheduleProposal | null;
  acceptedAt: string | null;
  rejectedAt: string | null;
  rejectionReason: string | null;
  cancelledAt: string | null;
  cancelledByUserId: string | null;
  cancellationReason: string | null;
  completedAt: string | null;
  completedByUserId: string | null;
  convertedTaskId?: string | null;
  rescheduleHistory?: MeetingRescheduleProposal[];
  events?: MeetingEvent[];
  busyHolds?: Array<{
    id: string;
    userId: string;
    startAt: string;
    endAt: string;
    source: string;
    rescheduleProposalId: string | null;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface MeetingsListResponse {
  items: Meeting[];
  meta: { total: number; page: number; limit: number; lastPage: number };
}

export interface MeetingsSummary {
  actorUserId: string;
  counts: Record<MeetingStatus, number>;
  needsResponse: number;
  upcoming: number;
}

export interface CounterpartyPerson {
  userId: string;
  name: string;
  email: string;
  role: string;
}

export interface CounterpartyBusiness {
  id: string;
  businessName: string;
}

export interface MeetingCounterpartiesResponse {
  people: CounterpartyPerson[];
  businesses: CounterpartyBusiness[];
}

export interface FindMeetingsParams {
  page?: number;
  limit?: number;
  status?: MeetingStatus;
  type?: MeetingType;
  from?: string;
  to?: string;
  upcoming?: boolean;
  search?: string;
}

export interface CreateMeetingInput {
  counterpartyType: MeetingCounterpartyType;
  counterpartyUserId?: string;
  businessId?: string;
  title: string;
  description?: string;
  meetingUrl?: string;
  startAt: string;
  endAt: string;
  reserveSlot?: boolean;
  timezone?: string;
}

export interface ProposeRescheduleInput {
  startAt: string;
  endAt: string;
  meetingUrl?: string;
  reason?: string;
  reserveSlot?: boolean;
}

export interface RespondRescheduleInput {
  decision: 'ACCEPT' | 'REJECT';
  reason?: string;
}

export interface ConvertMeetingToTaskInput {
  title?: string;
  description?: string;
  budget: number;
  assignedAgentId?: string;
  dueDate?: string;
  requiredSkills?: string[];
  centralProjectId?: string;
}

export interface MeetingErrorInfo {
  message: string;
  code?: string;
  status?: number;
  taskId?: string;
}

export function getMeetingErrorInfo(error: unknown): MeetingErrorInfo {
  const err = error as {
    response?: { status?: number; data?: Record<string, unknown> };
    message?: string;
  };
  const data = err?.response?.data;
  const rawMessage = data?.message;
  let message = 'The meeting request failed.';
  if (Array.isArray(rawMessage)) {
    message = rawMessage.map(String).join(', ');
  } else if (typeof rawMessage === 'string' && rawMessage.trim()) {
    message = rawMessage;
  } else if (Array.isArray(data?.errors)) {
    message = (data.errors as unknown[]).map(String).join(', ');
  } else if (typeof err?.message === 'string' && err.message.trim()) {
    message = err.message;
  }
  const code = typeof data?.code === 'string' ? data.code : undefined;
  if (code === 'MEETING_SLOT_UNAVAILABLE') {
    message =
      'That time is already reserved for one of the participants. Choose another slot or turn off reservation.';
  }
  return {
    message,
    code,
    status: err?.response?.status,
    taskId: typeof data?.taskId === 'string' ? data.taskId : undefined,
  };
}

export const meetingsApi = {
  list: async (params?: FindMeetingsParams): Promise<MeetingsListResponse> => {
    const res = await apiClient.get('/meetings', { params });
    return res.data;
  },
  summary: async (): Promise<MeetingsSummary> => {
    const res = await apiClient.get('/meetings/summary');
    return res.data;
  },
  counterparties: async (search?: string): Promise<MeetingCounterpartiesResponse> => {
    const res = await apiClient.get('/meetings/counterparties', {
      params: search ? { search } : undefined,
    });
    return res.data;
  },
  availability: async (params: {
    from: string;
    to: string;
    counterpartyType?: MeetingCounterpartyType;
    counterpartyUserId?: string;
    businessId?: string;
  }) => {
    const res = await apiClient.get('/meetings/availability', { params });
    return res.data as { from: string; to: string; busy: Array<{ startAt: string; endAt: string }> };
  },
  create: async (input: CreateMeetingInput): Promise<Meeting> => {
    const res = await apiClient.post('/meetings', input);
    return res.data;
  },
  get: async (id: string): Promise<Meeting> => {
    const res = await apiClient.get(`/meetings/${id}`);
    return res.data;
  },
  update: async (id: string, input: { title?: string; description?: string; meetingUrl?: string }): Promise<Meeting> => {
    const res = await apiClient.patch(`/meetings/${id}`, input);
    return res.data;
  },
  accept: async (id: string): Promise<Meeting> => {
    const res = await apiClient.post(`/meetings/${id}/accept`);
    return res.data;
  },
  reject: async (id: string, reason: string): Promise<Meeting> => {
    const res = await apiClient.post(`/meetings/${id}/reject`, { reason });
    return res.data;
  },
  reschedule: async (id: string, input: ProposeRescheduleInput): Promise<Meeting> => {
    const res = await apiClient.post(`/meetings/${id}/reschedule`, input);
    return res.data;
  },
  respondReschedule: async (
    id: string,
    proposalId: string,
    input: RespondRescheduleInput,
  ): Promise<Meeting> => {
    const res = await apiClient.post(`/meetings/${id}/reschedule/${proposalId}/respond`, input);
    return res.data;
  },
  cancel: async (id: string, reason?: string): Promise<Meeting> => {
    const res = await apiClient.post(`/meetings/${id}/cancel`, { reason });
    return res.data;
  },
  complete: async (id: string): Promise<Meeting> => {
    const res = await apiClient.post(`/meetings/${id}/complete`);
    return res.data;
  },
  convertToTask: async (
    id: string,
    input: ConvertMeetingToTaskInput,
  ): Promise<{ meeting: Meeting; task: { id: string; title: string; [key: string]: unknown } }> => {
    const res = await apiClient.post(`/meetings/${id}/convert-to-task`, input);
    return res.data;
  },
};

export function useMeetingsProfile() {
  return useQuery({
    queryKey: ['meetings-profile'],
    queryFn: async () => {
      const res = await apiClient.get('/auth/profile');
      const payload = res.data;
      if (payload && typeof payload === 'object' && 'data' in payload) {
        const outer = (payload as { data?: unknown }).data;
        if (outer && typeof outer === 'object' && 'data' in outer) {
          return (outer as { data: Record<string, unknown> }).data;
        }
        return outer as Record<string, unknown>;
      }
      return payload as Record<string, unknown>;
    },
    staleTime: 1000 * 60,
  });
}

export function useMeetings(params?: FindMeetingsParams, enabled = true) {
  return useQuery({
    queryKey: ['meetings', 'list', params],
    queryFn: () => meetingsApi.list(params),
    enabled,
    staleTime: 1000 * 15,
  });
}

export function useMeetingSummary(enabled = true) {
  return useQuery({
    queryKey: ['meetings', 'summary'],
    queryFn: () => meetingsApi.summary(),
    enabled,
    staleTime: 1000 * 15,
  });
}

export function useMeeting(id: string | null | undefined, enabled = true) {
  return useQuery({
    queryKey: ['meetings', 'detail', id],
    queryFn: () => meetingsApi.get(id as string),
    enabled: Boolean(id) && enabled,
    staleTime: 1000 * 10,
  });
}

export function useMeetingCounterparties(search: string, enabled = true) {
  return useQuery({
    queryKey: ['meetings', 'counterparties', search],
    queryFn: () => meetingsApi.counterparties(search || undefined),
    enabled,
    staleTime: 1000 * 30,
  });
}

function useInvalidateMeetings() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ['meetings'] });
  };
}

export function useCreateMeeting() {
  const invalidate = useInvalidateMeetings();
  return useMutation({
    mutationFn: (input: CreateMeetingInput) => meetingsApi.create(input),
    onSuccess: () => invalidate(),
  });
}

export function useAcceptMeeting() {
  const invalidate = useInvalidateMeetings();
  return useMutation({
    mutationFn: (id: string) => meetingsApi.accept(id),
    onSuccess: () => invalidate(),
  });
}

export function useRejectMeeting() {
  const invalidate = useInvalidateMeetings();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      meetingsApi.reject(id, reason),
    onSuccess: () => invalidate(),
  });
}

export function useRescheduleMeeting() {
  const invalidate = useInvalidateMeetings();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: ProposeRescheduleInput }) =>
      meetingsApi.reschedule(id, input),
    onSuccess: () => invalidate(),
  });
}

export function useRespondReschedule() {
  const invalidate = useInvalidateMeetings();
  return useMutation({
    mutationFn: ({
      id,
      proposalId,
      input,
    }: {
      id: string;
      proposalId: string;
      input: RespondRescheduleInput;
    }) => meetingsApi.respondReschedule(id, proposalId, input),
    onSuccess: () => invalidate(),
  });
}

export function useCancelMeeting() {
  const invalidate = useInvalidateMeetings();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      meetingsApi.cancel(id, reason),
    onSuccess: () => invalidate(),
  });
}

export function useCompleteMeeting() {
  const invalidate = useInvalidateMeetings();
  return useMutation({
    mutationFn: (id: string) => meetingsApi.complete(id),
    onSuccess: () => invalidate(),
  });
}

export function useConvertMeetingToTask() {
  const invalidate = useInvalidateMeetings();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: ConvertMeetingToTaskInput }) =>
      meetingsApi.convertToTask(id, input),
    onSuccess: () => invalidate(),
  });
}

import apiClient from '@/lib/apiClient';

export interface FoundationalEnrolmentRow {
  id: string;
  status: string;
  paymentStatus: string;
  programmeName: string;
  programmeVersionNumber: number;
  optionName: string;
  durationDays: number;
  progressPercent: number;
  mandatoryTotal: number;
  mandatoryCompleted: number;
  activitiesCompleted: number;
  startsAt: string | null;
  endsAt: string | null;
  completedAt: string | null;
  earlyCompletion: boolean;
  finalReviewStatus: string | null;
  awaitingVerificationCount: number;
  business?: {
    id: string;
    businessName: string;
    user?: { email?: string; firstName?: string; lastName?: string };
  };
}

export interface FoundationalSubmissionItem {
  id: string;
  attemptNumber: number;
  status: string;
  answers?: Record<string, unknown> | null;
  textResponse?: string | null;
  evidenceUrls?: string[];
  attachmentsMeta?: Array<{ url?: string; name?: string; mimeType?: string }> | null;
  externalReference?: string | null;
  submittedAt: string;
  enrolmentId: string;
  enrolment?: {
    id: string;
    programmeName: string;
    status: string;
    business?: { id: string; businessName: string; logoUrl?: string | null };
  };
  enrolmentActivity?: {
    id: string;
    activityId: string;
    status: string;
    dueAt?: string | null;
    activity?: {
      id: string;
      title: string;
      activityType: string;
      deliveryLocation: string;
      isMandatory: boolean;
    };
  };
}

export const foundationalProgrammeApi = {
  listEnrolments: async (params?: {
    search?: string;
    status?: string;
    page?: number;
    limit?: number;
  }) => {
    const res = await apiClient.get('/foundational-programme/enrolments', { params });
    return res.data as {
      success: boolean;
      data: FoundationalEnrolmentRow[];
      total: number;
    };
  },

  getEnrolment: async (enrolmentId: string) => {
    const res = await apiClient.get(
      `/foundational-programme/enrolments/${encodeURIComponent(enrolmentId)}`,
    );
    return res.data as { success: boolean; data: any };
  },

  listSubmissions: async (params?: {
    search?: string;
    status?: string;
    page?: number;
    limit?: number;
  }) => {
    const res = await apiClient.get('/foundational-programme/submissions', { params });
    return res.data as {
      success: boolean;
      data: FoundationalSubmissionItem[];
      total: number;
    };
  },

  reviewSubmission: async (
    submissionId: string,
    payload: { decision: 'APPROVED' | 'CHANGES_REQUESTED' | 'REJECTED'; notes?: string },
  ) => {
    const res = await apiClient.post(
      `/foundational-programme/submissions/${encodeURIComponent(submissionId)}/review`,
      payload,
    );
    return res.data;
  },

  verifyActivity: async (enrolmentId: string, activityId: string, notes?: string) => {
    const res = await apiClient.post(
      `/foundational-programme/enrolments/${encodeURIComponent(enrolmentId)}/activities/${encodeURIComponent(activityId)}/verify`,
      notes ? { notes } : {},
    );
    return res.data;
  },

  finalReview: async (
    enrolmentId: string,
    payload: {
      decision: 'APPROVED' | 'CHANGES_REQUESTED' | 'REFERRED';
      notes?: string;
      requestedChanges?: string;
    },
  ) => {
    const res = await apiClient.post(
      `/foundational-programme/enrolments/${encodeURIComponent(enrolmentId)}/final-review`,
      payload,
    );
    return res.data;
  },

  decideRecommendation: async (
    enrolmentId: string,
    resultId: string,
    decision: 'APPROVED' | 'DISMISSED',
  ) => {
    const res = await apiClient.post(
      `/foundational-programme/enrolments/${encodeURIComponent(enrolmentId)}/progression/${encodeURIComponent(resultId)}/decision`,
      { decision },
    );
    return res.data;
  },
};

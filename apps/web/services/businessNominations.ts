import apiClient from '@/lib/apiClient';

export type BusinessNominationStatus =
  | 'AWAITING_OWNER_VERIFICATION'
  | 'VERIFIED_CLAIMED'
  | 'REJECTED'
  | 'EXPIRED'
  | 'CANCELLED';

export interface StaffNominationPlace {
  googlePlaceId: string | null;
  name: string;
  formattedAddress: string;
  postcode: string;
  phone: string;
  website: string;
  category: string;
  alreadyClaimed: boolean;
  alreadyNominated: boolean;
}

export interface StaffBusinessNomination {
  id: string;
  claimToken: string;
  claimUrl: string;
  status: BusinessNominationStatus;
  businessName: string;
  googlePlaceId?: string | null;
  address?: string | null;
  postcode?: string | null;
  phone?: string | null;
  website?: string | null;
  category?: string | null;
  contactName?: string | null;
  contactEmail?: string | null;
  contactEmailPermitted: boolean;
  notes?: string | null;
  invitationSentAt?: string | null;
  invitationSentCount: number;
  invitationSent?: boolean;
  expiresAt: string;
  claimedBusiness?: { id: string; businessName: string; membershipStatus?: string } | null;
  verificationMethod?: string | null;
  verifiedAt?: string | null;
  createdAt: string;
}

export interface CreateStaffNominationPayload {
  businessName: string;
  googlePlaceId?: string;
  address?: string;
  postcode?: string;
  phone?: string;
  website?: string;
  category?: string;
  contactName?: string;
  contactEmail?: string;
  contactEmailPermitted?: boolean;
  notes?: string;
}

export const businessNominationsApi = {
  async searchPlaces(query: string): Promise<{
    places: StaffNominationPlace[];
    googlePlacesUnavailable: boolean;
  }> {
    const res = await apiClient.get('/business-nominations/search', {
      params: { query },
    });
    return res.data?.data ?? { places: [], googlePlacesUnavailable: false };
  },

  async list(params?: { status?: string; search?: string }): Promise<StaffBusinessNomination[]> {
    const res = await apiClient.get('/business-nominations', { params });
    return res.data?.data ?? [];
  },

  async create(payload: CreateStaffNominationPayload): Promise<StaffBusinessNomination> {
    const res = await apiClient.post('/business-nominations', payload);
    return res.data?.data ?? res.data;
  },

  async resend(id: string): Promise<StaffBusinessNomination> {
    const res = await apiClient.post(`/business-nominations/${encodeURIComponent(id)}/resend`);
    return res.data?.data ?? res.data;
  },

  async cancel(id: string): Promise<StaffBusinessNomination> {
    const res = await apiClient.post(`/business-nominations/${encodeURIComponent(id)}/cancel`);
    return res.data?.data ?? res.data;
  },
};

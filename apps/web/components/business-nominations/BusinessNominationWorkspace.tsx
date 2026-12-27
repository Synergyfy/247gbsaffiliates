'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import {
  businessNominationsApi,
  type StaffBusinessNomination,
  type StaffNominationPlace,
} from '@/services/businessNominations';
import { useAuthStore } from '@/store/useAuthStore';

function statusBadge(status: string) {
  switch (status) {
    case 'VERIFIED_CLAIMED':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'AWAITING_OWNER_VERIFICATION':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'REJECTED':
      return 'bg-red-50 text-red-700 border-red-200';
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200';
  }
}

export function BusinessNominationWorkspace() {
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  const isAccountManager =
    String(user?.role ?? '').replace(/-/g, '_').toUpperCase() === 'ACCOUNT_MANAGER';

  const [searchQuery, setSearchQuery] = useState('');
  const [places, setPlaces] = useState<StaffNominationPlace[]>([]);
  const [placesUnavailable, setPlacesUnavailable] = useState(false);
  const [searching, setSearching] = useState(false);
  const [selectedPlace, setSelectedPlace] = useState<StaffNominationPlace | null>(null);

  const [businessName, setBusinessName] = useState('');
  const [address, setAddress] = useState('');
  const [postcode, setPostcode] = useState('');
  const [phone, setPhone] = useState('');
  const [website, setWebsite] = useState('');
  const [category, setCategory] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactEmailPermitted, setContactEmailPermitted] = useState(false);
  const [notes, setNotes] = useState('');

  const [statusFilter, setStatusFilter] = useState('');

  const { data: nominations = [], isLoading, error } = useQuery<StaffBusinessNomination[]>({
    queryKey: ['staff-business-nominations', statusFilter],
    queryFn: () =>
      businessNominationsApi.list({
        status: statusFilter || undefined,
      }),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      businessNominationsApi.create({
        businessName: businessName.trim(),
        googlePlaceId: selectedPlace?.googlePlaceId || undefined,
        address: address.trim() || undefined,
        postcode: postcode.trim() || undefined,
        phone: phone.trim() || undefined,
        website: website.trim() || undefined,
        category: category.trim() || undefined,
        contactName: contactName.trim() || undefined,
        contactEmail: contactEmail.trim() || undefined,
        contactEmailPermitted: Boolean(contactEmail.trim() && contactEmailPermitted),
        notes: notes.trim() || undefined,
      }),
    onSuccess: (created) => {
      toast.success(
        created.invitationSent
          ? `Nomination submitted for ${created.businessName} and owner invitation emailed.`
          : `Nomination submitted for ${created.businessName}. Copy the claim link below to invite the owner.`,
      );
      setSelectedPlace(null);
      setBusinessName('');
      setAddress('');
      setPostcode('');
      setPhone('');
      setWebsite('');
      setCategory('');
      setContactName('');
      setContactEmail('');
      setContactEmailPermitted(false);
      setNotes('');
      void queryClient.invalidateQueries({ queryKey: ['staff-business-nominations'] });
    },
    onError: (err: any) => {
      const msg = err?.response?.data?.message || 'Could not submit business nomination.';
      toast.error(Array.isArray(msg) ? msg.join(', ') : msg);
    },
  });

  const resendMutation = useMutation({
    mutationFn: (id: string) => businessNominationsApi.resend(id),
    onSuccess: () => {
      toast.success('Owner verification invitation resent.');
      void queryClient.invalidateQueries({ queryKey: ['staff-business-nominations'] });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Could not resend invitation.');
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => businessNominationsApi.cancel(id),
    onSuccess: () => {
      toast.info('Nomination cancelled.');
      void queryClient.invalidateQueries({ queryKey: ['staff-business-nominations'] });
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Could not cancel nomination.');
    },
  });

  const handleSearch = async () => {
    if (searchQuery.trim().length < 2) return;
    setSearching(true);
    try {
      const res = await businessNominationsApi.searchPlaces(searchQuery.trim());
      setPlaces(res.places || []);
      setPlacesUnavailable(Boolean(res.googlePlacesUnavailable));
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message ||
          'Business lookup failed. You can enter the business details manually below.',
      );
    } finally {
      setSearching(false);
    }
  };

  const selectPlace = (place: StaffNominationPlace) => {
    setSelectedPlace(place);
    setBusinessName(place.name);
    setAddress(place.formattedAddress);
    setPostcode(place.postcode);
    setPhone(place.phone);
    setWebsite(place.website);
    setCategory(place.category);
  };

  const copyClaimUrl = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Claim link copied to clipboard.');
    } catch {
      toast.error('Could not copy link.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Search + submit nomination */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Nominate an unmanaged business for owner verification
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            {isAccountManager
              ? 'Search for an unmanaged business record on Google or enter its details directly. Central Hub Solution marks it as awaiting owner verification, emails the owner when permitted, and links you as Account Manager once verified.'
              : 'Search for an unmanaged business record on Google or enter its details directly. Central Hub Solution marks it as awaiting owner verification and emails the owner when permitted so they can verify ownership and complete onboarding.'}
          </p>
        </div>

        <div className="space-y-2.5">
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500">
            1. Search unmanaged business
          </label>
          <div className="flex gap-2">
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleSearch();
                }
              }}
              placeholder="Search business name, street, or UK postcode..."
              className="flex-1 rounded-xl border border-slate-200 px-3.5 py-2 text-sm focus:border-primary focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void handleSearch()}
              disabled={searching || searchQuery.trim().length < 2}
              className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {searching ? 'Searching...' : 'Search'}
            </button>
          </div>

          {placesUnavailable && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              Google Places lookup is unavailable on Central Hub right now — enter the business details below.
            </p>
          )}

          {places.length > 0 && (
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 max-h-60 overflow-y-auto">
              {places.map((place, idx) => (
                <div
                  key={place.googlePlaceId || `${place.name}-${idx}`}
                  className="flex items-center justify-between gap-3 p-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{place.name}</p>
                    <p className="text-xs text-slate-500 truncate">
                      {place.formattedAddress || place.postcode || 'No address listed'}
                    </p>
                  </div>
                  {place.alreadyClaimed ? (
                    <span className="shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                      Already claimed
                    </span>
                  ) : place.alreadyNominated ? (
                    <span className="shrink-0 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-800">
                      Awaiting verification
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => selectPlace(place)}
                      className="shrink-0 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-white hover:opacity-95"
                    >
                      {selectedPlace?.googlePlaceId === place.googlePlaceId ? 'Selected' : 'Select'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!businessName.trim()) return;
            createMutation.mutate();
          }}
          className="space-y-4"
        >
          {selectedPlace && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-xs text-blue-900">
              <span>
                Linked to Google Place: <strong>{selectedPlace.name}</strong>
              </span>
              <button
                type="button"
                onClick={() => setSelectedPlace(null)}
                className="font-bold text-blue-700 hover:underline shrink-0"
              >
                Clear place selection
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Business name *
              </label>
              <input
                required
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                placeholder="e.g. Toby Babas"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Postcode</label>
              <input
                value={postcode}
                onChange={(e) => setPostcode(e.target.value)}
                placeholder="SW1A 1AA"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="12 High Street, London"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Website</label>
              <input
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Owner / contact name
              </label>
              <input
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Owner contact email
              </label>
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="owner@business.co.uk"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
              />
            </div>
          </div>

          {contactEmail.trim() && (
            <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={contactEmailPermitted}
                onChange={(e) => setContactEmailPermitted(e.target.checked)}
                className="mt-0.5 rounded border-slate-300"
              />
              <span className="text-xs text-slate-700">
                Contact email use is permitted — Central Hub Solution may send the business owner a nomination claim invitation.
              </span>
            </label>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Outreach context or referral details..."
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={createMutation.isPending}
            className="rounded-xl bg-primary px-5 py-2.5 text-xs font-bold text-white hover:opacity-95 disabled:opacity-50"
          >
            {createMutation.isPending ? 'Submitting...' : 'Submit business nomination'}
          </button>
        </form>
      </div>

      {/* Nomination status list */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">Submitted business nominations</h3>
            <p className="text-xs text-slate-500">
              Track owner verification status and share direct claim links.
            </p>
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
          >
            <option value="">All statuses</option>
            <option value="AWAITING_OWNER_VERIFICATION">Awaiting owner verification</option>
            <option value="VERIFIED_CLAIMED">Verified &amp; claimed</option>
            <option value="REJECTED">Rejected</option>
            <option value="EXPIRED">Expired</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>

        {error ? (
          <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            {(error as any)?.response?.data?.message ||
              'Could not load nominations from Central Hub. Verify MCOM Service Mesh credentials and scopes (central:read, central:issue).'}
          </p>
        ) : isLoading ? (
          <p className="text-xs text-slate-500 py-6 text-center">Loading nominations...</p>
        ) : nominations.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">
            No business nominations submitted yet.
          </p>
        ) : (
          <div className="space-y-3">
            {nominations.map((nom) => (
              <div
                key={nom.id}
                className="rounded-xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-slate-900">{nom.businessName}</span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${statusBadge(nom.status)}`}
                    >
                      {nom.status.replaceAll('_', ' ')}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    {[nom.address, nom.postcode, nom.contactEmail].filter(Boolean).join(' • ') ||
                      'No extra details'}
                  </p>
                  {nom.status === 'VERIFIED_CLAIMED' && nom.verifiedAt && (
                    <p className="text-[11px] font-semibold text-emerald-700">
                      Owner verified on {new Date(nom.verifiedAt).toLocaleDateString()}
                      {nom.verificationMethod
                        ? ` (${nom.verificationMethod.replaceAll('_', ' ')})`
                        : ''}
                    </p>
                  )}
                </div>

                {nom.status === 'AWAITING_OWNER_VERIFICATION' && (
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => void copyClaimUrl(nom.claimUrl)}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Copy claim link
                    </button>
                    {nom.contactEmail && nom.contactEmailPermitted && (
                      <button
                        type="button"
                        disabled={resendMutation.isPending}
                        onClick={() => resendMutation.mutate(nom.id)}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Resend email
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={cancelMutation.isPending}
                      onClick={() => cancelMutation.mutate(nom.id)}
                      className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

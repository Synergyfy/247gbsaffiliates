'use client';

import { useEffect, useState } from 'react';
import {
  useCreateMeeting,
  useMeetingCounterparties,
  getMeetingErrorInfo,
  type CounterpartyBusiness,
  type CounterpartyPerson,
  type Meeting,
  type MeetingCounterpartyType,
} from '@/hooks/useMeetings';
import {
  combineDateAndTime,
  DEFAULT_MEETING_TIMEZONE,
  toDateInputValue,
  validateMeetingUrl,
  validateMeetingWindow,
} from '@/lib/meetingTime';

export interface MeetingPreset {
  counterpartyType: MeetingCounterpartyType;
  counterpartyUserId?: string;
  businessId?: string;
  name: string;
  email?: string;
}

interface ScheduleMeetingModalProps {
  isOpen: boolean;
  onClose: () => void;
  preset?: MeetingPreset | null;
  onCreated?: (meeting: Meeting) => void;
}

function defaultDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return toDateInputValue(d);
}

function personType(person: CounterpartyPerson): MeetingCounterpartyType {
  const role = String(person.role || '').toUpperCase().replace('-', '_');
  return role === 'ACCOUNT_MANAGER' ? 'ACCOUNT_MANAGER' : 'CONSULTANT';
}

function personRoleLabel(person: CounterpartyPerson): string {
  const role = String(person.role || '').toUpperCase().replace('-', '_');
  return role === 'ACCOUNT_MANAGER' ? 'Account manager' : 'Consultant';
}

export default function ScheduleMeetingModal({
  isOpen,
  onClose,
  preset = null,
  onCreated,
}: ScheduleMeetingModalProps) {
  const createMeeting = useCreateMeeting();

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selected, setSelected] = useState<MeetingPreset | null>(preset);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [meetingUrl, setMeetingUrl] = useState('');
  const [date, setDate] = useState(defaultDate());
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:00');
  const [reserveSlot, setReserveSlot] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSelected(preset);
    setSearch('');
    setDebouncedSearch('');
    setTitle('');
    setDescription('');
    setMeetingUrl('');
    setDate(defaultDate());
    setStartTime('10:00');
    setEndTime('11:00');
    setReserveSlot(false);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, preset?.counterpartyType, preset?.counterpartyUserId, preset?.businessId]);

  useEffect(() => {
    if (!isOpen) return;
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search, isOpen]);

  const counterpartiesQuery = useMeetingCounterparties(debouncedSearch, isOpen);
  const people = counterpartiesQuery.data?.people ?? [];
  const businesses = counterpartiesQuery.data?.businesses ?? [];

  if (!isOpen) return null;

  const selectBusiness = (business: CounterpartyBusiness) => {
    setSelected({
      counterpartyType: 'BUSINESS',
      businessId: business.id,
      name: business.businessName,
    });
    setError(null);
  };

  const selectPerson = (person: CounterpartyPerson) => {
    setSelected({
      counterpartyType: personType(person),
      counterpartyUserId: person.userId,
      name: person.name,
      email: person.email,
    });
    setError(null);
  };

  const isSelectedBusiness = (business: CounterpartyBusiness) =>
    selected?.counterpartyType === 'BUSINESS' && selected.businessId === business.id;

  const isSelectedPerson = (person: CounterpartyPerson) =>
    selected?.counterpartyUserId === person.userId &&
    selected.counterpartyType === personType(person);

  const handleSubmit = async () => {
    setError(null);
    if (!selected) {
      setError('Choose the business or person you want to meet.');
      return;
    }
    if (title.trim().length < 3) {
      setError('Meeting title must be at least 3 characters.');
      return;
    }
    const urlError = validateMeetingUrl(meetingUrl);
    if (urlError) {
      setError(urlError);
      return;
    }
    const startAt = combineDateAndTime(date, startTime);
    const endAt = combineDateAndTime(date, endTime);
    const timeError = validateMeetingWindow(startAt, endAt, { requireFuture: true });
    if (timeError || !startAt || !endAt) {
      setError(timeError || 'Choose a valid date and time.');
      return;
    }

    try {
      const meeting = await createMeeting.mutateAsync({
        counterpartyType: selected.counterpartyType,
        ...(selected.counterpartyType === 'BUSINESS'
          ? { businessId: selected.businessId }
          : { counterpartyUserId: selected.counterpartyUserId }),
        title: title.trim(),
        description: description.trim() || undefined,
        meetingUrl: meetingUrl.trim() || undefined,
        startAt: startAt.toISOString(),
        endAt: endAt.toISOString(),
        reserveSlot,
        timezone: DEFAULT_MEETING_TIMEZONE,
      });
      onCreated?.(meeting);
      onClose();
    } catch (err) {
      setError(getMeetingErrorInfo(err).message);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Schedule meeting"
    >
      <div
        className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
        onClick={onClose}
        aria-hidden="true"
      />
      <div className="relative my-auto w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-2xl flex flex-col max-h-[92vh]">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4 shrink-0">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-blue-700">
              Meeting scheduler
            </p>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 mt-0.5">
              Schedule a meeting
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Add your Google Meet, Zoho or Teams link. No video call is created here.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="Close"
          >
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-4 text-xs sm:text-sm">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                Who are you meeting?
              </p>
              {selected && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-800">
                  <span className="material-symbols-outlined !text-sm">check_circle</span>
                  {selected.name}
                  {selected.email ? ` · ${selected.email}` : ''}
                </span>
              )}
            </div>

            <div className="relative">
              <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-base text-slate-400">
                search
              </span>
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search businesses, consultants or account managers by name or email..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs sm:text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>

            {counterpartiesQuery.isLoading ? (
              <p className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-3 text-xs text-slate-500">
                Loading available businesses and people...
              </p>
            ) : counterpartiesQuery.isError ? (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800 flex items-center justify-between gap-2">
                <span>Could not load counterparties.</span>
                <button
                  type="button"
                  onClick={() => void counterpartiesQuery.refetch()}
                  className="font-bold underline"
                >
                  Retry
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {businesses.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      Businesses
                    </p>
                    <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
                      {businesses.map((business) => {
                        const active = isSelectedBusiness(business);
                        return (
                          <button
                            key={business.id}
                            type="button"
                            onClick={() => selectBusiness(business)}
                            className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors ${
                              active ? 'bg-blue-50' : 'hover:bg-slate-50'
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <span className="material-symbols-outlined text-base text-blue-700">
                                storefront
                              </span>
                              <span className="truncate text-xs font-semibold text-slate-900">
                                {business.businessName}
                              </span>
                            </span>
                            {active && (
                              <span className="material-symbols-outlined text-base text-blue-700">
                                check
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {people.length > 0 && (
                  <div>
                    <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                      People
                    </p>
                    <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100">
                      {people.map((person) => {
                        const active = isSelectedPerson(person);
                        return (
                          <button
                            key={`${person.role}-${person.userId}`}
                            type="button"
                            onClick={() => selectPerson(person)}
                            className={`flex w-full items-center justify-between gap-2 px-3 py-2 text-left transition-colors ${
                              active ? 'bg-blue-50' : 'hover:bg-slate-50'
                            }`}
                          >
                            <span className="min-w-0">
                              <span className="block truncate text-xs font-semibold text-slate-900">
                                {person.name}
                                <span className="ml-1.5 font-normal text-slate-500">
                                  · {personRoleLabel(person)}
                                </span>
                              </span>
                              <span className="block truncate text-[11px] text-slate-500">
                                {person.email}
                              </span>
                            </span>
                            {active && (
                              <span className="material-symbols-outlined text-base text-blue-700">
                                check
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {businesses.length === 0 && people.length === 0 && (
                  <p className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-4 text-center text-xs text-slate-500">
                    {debouncedSearch
                      ? 'No businesses or people match that search.'
                      : 'No businesses or people are available to schedule with yet.'}
                  </p>
                )}
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="m-title">
                Title
              </label>
              <input
                id="m-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={200}
                placeholder="e.g. Weekly account review"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="m-desc">
                Description <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <textarea
                id="m-desc"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                rows={3}
                maxLength={5000}
                placeholder="Agenda, context or anything the other person should know."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="m-date">
                Date
              </label>
              <input
                id="m-date"
                type="date"
                value={date}
                onChange={(event) => setDate(event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="m-start">
                Start time
              </label>
              <input
                id="m-start"
                type="time"
                value={startTime}
                onChange={(event) => setStartTime(event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="m-end">
                End time
              </label>
              <input
                id="m-end"
                type="time"
                value={endTime}
                onChange={(event) => setEndTime(event.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
          </div>
          <p className="-mt-2 text-[11px] text-slate-400">
            Times are scheduled in {DEFAULT_MEETING_TIMEZONE}.
          </p>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700" htmlFor="m-url">
              Meeting link{' '}
              <span className="font-normal text-slate-400">(Google Meet, Zoho, Teams...)</span>
            </label>
            <input
              id="m-url"
              type="url"
              value={meetingUrl}
              onChange={(event) => setMeetingUrl(event.target.value)}
              maxLength={2048}
              placeholder="https://meet.google.com/abc-defg-hij"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:text-sm text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
            />
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
            <input
              type="checkbox"
              checked={reserveSlot}
              onChange={(event) => setReserveSlot(event.target.checked)}
              className="mt-0.5 h-4 w-4 accent-blue-600"
            />
            <span>
              <span className="block text-xs font-bold text-slate-900">Reserve this time</span>
              <span className="mt-0.5 block text-[11px] text-slate-500">
                Blocks this date and time for both participants. No other meeting can be scheduled then
                until this meeting is cancelled, declined or postponed.
              </span>
            </span>
          </label>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-medium text-red-800">
              {error}
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 px-5 py-4 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void handleSubmit()}
            disabled={createMeeting.isPending}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {createMeeting.isPending && (
              <span className="material-symbols-outlined !text-sm animate-spin">
                progress_activity
              </span>
            )}
            Send meeting invitation
          </button>
        </div>
      </div>
    </div>
  );
}

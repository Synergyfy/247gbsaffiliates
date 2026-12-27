'use client';

import { useState } from 'react';
import { BusinessAcquisitionWorkspace } from '@/components/business-acquisition/BusinessAcquisitionWorkspace';
import { BusinessNominationWorkspace } from '@/components/business-nominations/BusinessNominationWorkspace';

export default function AccountManagerBusinessesPage() {
  const [tab, setTab] = useState<'acquisition' | 'nominations'>('acquisition');

  return (
    <div className="space-y-4">
      <div className="px-4 sm:px-6 pt-5">
        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
          <button
            type="button"
            onClick={() => setTab('acquisition')}
            className={`rounded-lg px-4 py-2 text-xs font-bold transition-colors ${
              tab === 'acquisition'
                ? 'bg-primary text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Managed Clients &amp; Acquisition
          </button>
          <button
            type="button"
            onClick={() => setTab('nominations')}
            className={`rounded-lg px-4 py-2 text-xs font-bold transition-colors ${
              tab === 'nominations'
                ? 'bg-primary text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Nominate &amp; Claim Businesses
          </button>
        </div>
      </div>

      {tab === 'acquisition' ? (
        <BusinessAcquisitionWorkspace
          title="Business acquisition & managed clients"
          description="Acquire businesses directly, record local outreach, and keep the original introducing affiliate separate from the clients you manage."
        />
      ) : (
        <div className="px-4 sm:px-6 pb-10">
          <BusinessNominationWorkspace />
        </div>
      )}
    </div>
  );
}

'use client';

import { useState } from 'react';
import { BusinessAcquisitionWorkspace } from '@/components/business-acquisition/BusinessAcquisitionWorkspace';
import { BusinessNominationWorkspace } from '@/components/business-nominations/BusinessNominationWorkspace';

export default function AgentBusinessesPage() {
  const [tab, setTab] = useState<'acquisition' | 'nominations'>('acquisition');

  return (
    <div className="space-y-4">
      <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
        <button
          type="button"
          onClick={() => setTab('acquisition')}
          className={`rounded-lg px-4 py-2 text-xs font-bold transition-colors ${
            tab === 'acquisition'
              ? 'bg-blue-700 text-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          My Businesses
        </button>
        <button
          type="button"
          onClick={() => setTab('nominations')}
          className={`rounded-lg px-4 py-2 text-xs font-bold transition-colors ${
            tab === 'nominations'
              ? 'bg-blue-700 text-white'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Nominate &amp; Claim Businesses
        </button>
      </div>

      {tab === 'acquisition' ? (
        <BusinessAcquisitionWorkspace
          title="My businesses"
          description="Talk to businesses in your local community, invite them onto Central Hub Solution and track every stage from first conversation to verified onboarding."
        />
      ) : (
        <BusinessNominationWorkspace />
      )}
    </div>
  );
}

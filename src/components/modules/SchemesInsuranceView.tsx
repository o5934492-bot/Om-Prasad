import React, { useState } from 'react';
import { ExternalLink, ShieldCheck, Calculator } from 'lucide-react';
import { VERIFIED_GOV_SCHEMES } from '../../data/agriReferenceData';
import { calculateEMI } from '../../utils/agriLogic';

interface SchemesInsuranceViewProps {
  mode: 'schemes' | 'insurance';
}

export const SchemesInsuranceView: React.FC<SchemesInsuranceViewProps> = ({ mode }) => {
  const [schemeQuery, setSchemeQuery] = useState('');
  const [catFilter, setCatFilter] = useState('All');

  // EMI calculator state
  const [principal, setPrincipal] = useState(150000);
  const [rate, setRate] = useState(7);
  const [months, setMonths] = useState(12);
  const emi = calculateEMI(principal, rate, months);

  if (mode === 'insurance') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1F4D3A]">Crop Insurance & Agricultural Loans</h1>
          <p className="text-sm text-[#27332C]/75">
            Plan agricultural credit repayments and review PMFBY crop loss claim procedures. Actual loan rates and insurance approvals depend on your bank/state terms.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* EMI & Interest Calculator */}
          <div className="lg:col-span-6 rounded-2xl border border-[#1F4D3A]/15 bg-white p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#1F4D3A]">
              <Calculator className="w-5 h-5 text-[#6DAB72]" />
              <h2 className="font-display text-lg font-bold">Farm Loan EMI & Interest Calculator</h2>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-[#1F4D3A] mb-1">Loan Principal (₹)</label>
                <input
                  type="number"
                  min="5000"
                  step="5000"
                  value={principal}
                  onChange={(e) => setPrincipal(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#1F4D3A] mb-1">Annual Interest Rate (%)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={rate}
                    onChange={(e) => setRate(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#1F4D3A] mb-1">Tenure (Months)</label>
                  <input
                    type="number"
                    min="1"
                    max="120"
                    value={months}
                    onChange={(e) => setMonths(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 rounded-xl bg-[#F8F6EF] p-4 border border-[#1F4D3A]/12 text-xs">
              <div>
                <span className="text-[#8B674A]">Monthly EMI</span>
                <p className="mt-1 font-mono text-lg font-bold text-[#1F4D3A] tabular-nums">
                  ₹{emi.monthlyEmi.toLocaleString('en-IN')}
                </p>
              </div>
              <div>
                <span className="text-[#8B674A]">Total Interest</span>
                <p className="mt-1 font-mono text-lg font-bold text-[#C9784A] tabular-nums">
                  ₹{emi.totalInterest.toLocaleString('en-IN')}
                </p>
              </div>
              <div>
                <span className="text-[#8B674A]">Total Repayment</span>
                <p className="mt-1 font-mono text-lg font-bold text-[#1F4D3A] tabular-nums">
                  ₹{emi.totalPayment.toLocaleString('en-IN')}
                </p>
              </div>
            </div>

            <p className="text-[11px] text-[#27332C]/70 leading-relaxed">
              Reference: Under RBI/Govt Kisan Credit Card guidelines, short-term crop loans up to ₹3 lakh carry a 7% benchmark rate with 3% prompt-repayment subvention (effective 4% p.a.). Confirm exact sanction terms with your Cooperative/Commercial bank.
            </p>
          </div>

          {/* Crop Insurance Claim Checklist */}
          <div className="lg:col-span-6 rounded-2xl border border-[#1F4D3A]/15 bg-white p-6 space-y-4">
            <div className="flex items-center gap-2 text-[#1F4D3A]">
              <ShieldCheck className="w-5 h-5 text-[#6DAB72]" />
              <h2 className="font-display text-lg font-bold">PMFBY Crop Insurance Claim Checklist</h2>
            </div>
            <ol className="space-y-2.5 text-xs sm:text-sm text-[#27332C]/85 list-decimal pl-5 leading-relaxed">
              <li>
                <strong>Report localized damage within 72 hours</strong> (hailstorm, inundation, landslide) via Krishi Rakshak Helpline <strong>14447</strong>, Crop Insurance App, or your bank branch.
              </li>
              <li>
                Keep your <strong>Application / Policy Number</strong>, Aadhaar Card, Bank Passbook copy, and Land Record (RoR / Khatauni) ready.
              </li>
              <li>
                Take timestamped photographs of damaged crop plots before clearing fields for the next sowing.
              </li>
              <li>
                Verify seasonal cut-off dates and notified crops on{' '}
                <a
                  href="https://pmfby.gov.in"
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-[#1F4D3A] underline"
                >
                  pmfby.gov.in
                </a>
                .
              </li>
            </ol>
          </div>
        </div>
      </div>
    );
  }

  const categories = ['All', ...Array.from(new Set(VERIFIED_GOV_SCHEMES.map((s) => s.category)))];
  const filtered = VERIFIED_GOV_SCHEMES.filter((s) => {
    const matchQ =
      s.name.toLowerCase().includes(schemeQuery.toLowerCase()) ||
      s.description.toLowerCase().includes(schemeQuery.toLowerCase());
    const matchCat = catFilter === 'All' || s.category === catFilter;
    return matchQ && matchCat;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1F4D3A]">Indian Government Agriculture Schemes</h1>
          <p className="text-sm text-[#27332C]/75">
            Verified central and state-implemented farmer benefit references with official portal links. Eligibility and approval are subject to official portal verification.
          </p>
        </div>
        <input
          type="text"
          value={schemeQuery}
          onChange={(e) => setSchemeQuery(e.target.value)}
          placeholder="Search schemes..."
          className="rounded-lg border border-[#1F4D3A]/20 bg-white px-3.5 py-2 text-sm w-full sm:w-64"
        />
      </div>

      <div className="flex flex-wrap gap-1.5">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setCatFilter(cat)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              catFilter === cat ? 'bg-[#1F4D3A] text-white' : 'bg-white border border-[#1F4D3A]/15 text-[#1F4D3A]'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {filtered.map((s) => (
          <div key={s.id} className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 sm:p-6 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-medium text-[#8B674A]">
                  {s.category} · {s.stateScope}
                </p>
                <h2 className="mt-1 font-display text-lg font-bold text-[#1F4D3A]">{s.name}</h2>
              </div>
              <a
                href={s.officialUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-[#1F4D3A]/20 px-3 py-1.5 text-xs font-semibold text-[#1F4D3A] hover:bg-[#DCE8D5]/50 shrink-0"
              >
                <span>Official Portal</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
            <p className="text-xs sm:text-sm text-[#27332C]/80 leading-relaxed">{s.description}</p>
            <div className="rounded-xl bg-[#F8F6EF] p-3.5 border border-[#1F4D3A]/10 text-xs space-y-1.5">
              <p><strong>Benefits:</strong> {s.benefits}</p>
              <p><strong>Required Documents:</strong> {s.documents.join(', ')}</p>
              <p><strong>Deadline:</strong> {s.deadlineNote}</p>
            </div>
            <p className="text-[11px] text-[#27332C]/65">
              Source: {s.source} · Last verified {s.lastVerified}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};

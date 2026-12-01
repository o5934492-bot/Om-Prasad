import React, { useState } from 'react';
import { Plus, ShieldAlert, Trash2 } from 'lucide-react';
import type { FertilizerRecord, PestRecord, SeedRecord } from '../../types/agri';
import { calculateSeedPlan } from '../../utils/agriLogic';
import { apiFetch } from '../../utils/apiClient';

interface FertilizerSeedsPestViewProps {
  mode: 'fertilizer' | 'pests';
  fertilizerRecords: FertilizerRecord[];
  seedRecords: SeedRecord[];
  pestRecords: PestRecord[];
  onAddFertilizer: (r: FertilizerRecord) => void;
  onDeleteFertilizer: (id: string) => void;
  onAddSeed: (r: SeedRecord) => void;
  onAddPest: (r: PestRecord) => void;
}

export const FertilizerSeedsPestView: React.FC<FertilizerSeedsPestViewProps> = ({
  mode,
  fertilizerRecords,
  seedRecords,
  pestRecords,
  onAddFertilizer,
  onDeleteFertilizer,
  onAddSeed,
  onAddPest,
}) => {
  const [seedCalcCrop, setSeedCalcCrop] = useState('Wheat');
  const [seedCalcAcres, setSeedCalcAcres] = useState(2.5);
  const seedPlan = calculateSeedPlan(seedCalcCrop, seedCalcAcres);

  const [fertForm, setFertForm] = useState({
    fieldName: 'North Canal Plot',
    crop: 'Wheat',
    productName: 'Neem Coated Urea',
    type: 'NPK' as FertilizerRecord['type'],
    quantityKg: 45,
    costInr: 270,
    date: new Date().toISOString().slice(0, 10),
  });

  const [seedForm, setSeedForm] = useState({
    crop: 'Wheat',
    variety: 'DBW-187',
    quantityKg: 40,
    supplier: 'KVK Seed Hub',
    costInr: 1920,
    sowingSeason: 'Rabi',
    treated: true,
    date: new Date().toISOString().slice(0, 10),
  });

  const [pestForm, setPestForm] = useState({
    crop: 'Mustard',
    fieldName: 'East Ridge Plot',
    issueType: 'Pest' as 'Pest' | 'Weed',
    symptoms: '',
    managementUsed: '',
    date: new Date().toISOString().slice(0, 10),
  });

  const [fertError, setFertError] = useState<string | null>(null);
  const [seedError, setSeedError] = useState<string | null>(null);
  const [pestError, setPestError] = useState<string | null>(null);

  const handleSaveFert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fertForm.productName.trim() || !fertForm.crop.trim()) {
      setFertError('Product name and crop are required.');
      return;
    }
    setFertError(null);
    try {
      const res = await apiFetch<{ item: FertilizerRecord }>('/api/fertilizer', {
        method: 'POST',
        body: JSON.stringify(fertForm),
      });
      onAddFertilizer(res.item);
    } catch (err: any) {
      setFertError(err.message || 'Unable to save fertilizer record.');
    }
  };

  const handleSaveSeed = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!seedForm.crop.trim() || !seedForm.variety.trim()) {
      setSeedError('Crop and variety are required.');
      return;
    }
    setSeedError(null);
    try {
      const res = await apiFetch<{ item: SeedRecord }>('/api/seeds', {
        method: 'POST',
        body: JSON.stringify(seedForm),
      });
      onAddSeed(res.item);
    } catch (err: any) {
      setSeedError(err.message || 'Unable to save seed record.');
    }
  };

  const handleSavePest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pestForm.symptoms.trim()) {
      setPestError('Please describe visible symptoms.');
      return;
    }
    setPestError(null);
    try {
      const res = await apiFetch<{ item: PestRecord }>('/api/pests', {
        method: 'POST',
        body: JSON.stringify(pestForm),
      });
      onAddPest(res.item);
      setPestForm((p) => ({ ...p, symptoms: '', managementUsed: '' }));
    } catch (err: any) {
      setPestError(err.message || 'Unable to save monitoring record.');
    }
  };

  if (mode === 'pests') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1F4D3A]">Pest & Weed Management (IPM)</h1>
          <p className="text-sm text-[#27332C]/75">
            Record field pest/weed observations and prioritize cultural, biological, and label-compliant integrated management.
          </p>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-[#C9784A]/40 bg-[#C9784A]/10 p-4 text-xs text-[#27332C]">
          <ShieldAlert className="w-4 h-4 text-[#C9784A] shrink-0 mt-0.5" />
          <span>
            Safety Warning: Never apply banned or unregistered pesticides. Always wear Personal Protective Equipment (gloves, mask, protective eyewear), follow CIB&RC label dosages, obey Pre-Harvest Interval (PHI) waiting periods, and verify with your local KVK expert.
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form onSubmit={handleSavePest} className="lg:col-span-5 rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 space-y-3 text-xs">
            <h2 className="font-display text-lg font-bold text-[#1F4D3A]">Log Field Scouting Record</h2>
            {pestError && <p className="text-xs font-medium text-[#C9784A]">{pestError}</p>}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-[#1F4D3A] mb-1">Crop</label>
                <input
                  type="text"
                  value={pestForm.crop}
                  onChange={(e) => setPestForm((p) => ({ ...p, crop: e.target.value }))}
                  className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#1F4D3A] mb-1">Issue Type</label>
                <select
                  value={pestForm.issueType}
                  onChange={(e) => setPestForm((p) => ({ ...p, issueType: e.target.value as any }))}
                  className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
                >
                  <option value="Pest">Insect / Pest</option>
                  <option value="Weed">Weed Competition</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block font-semibold text-[#1F4D3A] mb-1">Visible Symptoms</label>
              <textarea
                rows={2}
                required
                value={pestForm.symptoms}
                onChange={(e) => setPestForm((p) => ({ ...p, symptoms: e.target.value }))}
                placeholder="e.g. Sticky honeydew & curling on mustard flower buds"
                className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#1F4D3A] mb-1">IPM Action Taken</label>
              <input
                type="text"
                value={pestForm.managementUsed}
                onChange={(e) => setPestForm((p) => ({ ...p, managementUsed: e.target.value }))}
                placeholder="e.g. Yellow sticky traps + Neem oil 1500 PPM spray"
                className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#1F4D3A] py-2.5 text-sm font-semibold text-white hover:bg-[#163829] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Save Monitoring Record</span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            <div className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-5">
              <h2 className="font-display text-lg font-bold text-[#1F4D3A]">IPM Control Hierarchy</h2>
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl bg-[#F8F6EF] p-3 border border-[#1F4D3A]/10">
                  <p className="font-semibold text-[#1F4D3A]">1. Cultural Prevention</p>
                  <p className="mt-1 text-[#27332C]/80">Crop rotation, clean bunds, resistant varieties, timely sowing.</p>
                </div>
                <div className="rounded-xl bg-[#F8F6EF] p-3 border border-[#1F4D3A]/10">
                  <p className="font-semibold text-[#1F4D3A]">2. Biological & Traps</p>
                  <p className="mt-1 text-[#27332C]/80">Pheromone traps, yellow sticky cards, Neem-based formulations, Trichoderma.</p>
                </div>
                <div className="rounded-xl bg-[#F8F6EF] p-3 border border-[#1F4D3A]/10">
                  <p className="font-semibold text-[#1F4D3A]">3. Targeted Approved Use</p>
                  <p className="mt-1 text-[#27332C]/80">Only when crossing Economic Threshold Level, with PPE and PHI compliance.</p>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-5">
              <h3 className="font-display text-base font-bold text-[#1F4D3A]">Pest & Weed Monitoring Log</h3>
              <div className="mt-3 divide-y divide-[#1F4D3A]/10">
                {pestRecords.map((rec) => (
                  <div key={rec.id} className="py-3 text-xs">
                    <p className="font-semibold text-[#1F4D3A]">
                      {rec.crop} · {rec.issueType} ({rec.fieldName})
                    </p>
                    <p className="text-[#27332C]/80 mt-0.5">{rec.symptoms}</p>
                    <p className="text-[#8B674A] mt-0.5">
                      Action: {rec.managementUsed || 'Monitoring only'} · {rec.date}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#1F4D3A]">Fertilizer & Seed Management</h1>
        <p className="text-sm text-[#27332C]/75">
          Calculate seed rates, track NPK & organic compost applications, and record supplier purchases.
        </p>
      </div>

      {/* Seed Quantity Calculator */}
      <div className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 sm:p-6">
        <h2 className="font-display text-lg font-bold text-[#1F4D3A]">Seed Quantity & Spacing Calculator</h2>
        <div className="mt-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-[#1F4D3A] mb-1">Crop</label>
            <select
              value={seedCalcCrop}
              onChange={(e) => setSeedCalcCrop(e.target.value)}
              className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
            >
              {['Wheat', 'Rice', 'Maize', 'Mustard', 'Chickpea', 'Cotton', 'Tomato', 'Potato'].map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-[#1F4D3A] mb-1">Area (Acres)</label>
            <input
              type="number"
              step="0.5"
              min="0.25"
              value={seedCalcAcres}
              onChange={(e) => setSeedCalcAcres(Number(e.target.value))}
              className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm font-mono"
            />
          </div>
          <div className="md:col-span-6 grid grid-cols-3 gap-3 rounded-xl bg-[#F8F6EF] p-3.5 border border-[#1F4D3A]/10 text-xs">
            <div>
              <span className="text-[#8B674A]">Est. Seed Qty</span>
              <p className="font-mono text-base font-bold text-[#1F4D3A] tabular-nums">{seedPlan.recommendedSeedKg} kg</p>
            </div>
            <div>
              <span className="text-[#8B674A]">Row Spacing</span>
              <p className="font-semibold text-[#1F4D3A]">{seedPlan.spacingCm}</p>
            </div>
            <div>
              <span className="text-[#8B674A]">Est. Seed Cost</span>
              <p className="font-mono text-base font-bold text-[#1F4D3A] tabular-nums">
                ₹{seedPlan.estimatedSeedCostInr.toLocaleString('en-IN')}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Fertilizer + Seed Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#1F4D3A]">Fertilizer & Compost Applications</h2>
          {fertError && <p className="text-xs font-medium text-[#C9784A]">{fertError}</p>}
          <form onSubmit={handleSaveFert} className="grid grid-cols-2 gap-2.5 text-xs">
            <input
              type="text"
              placeholder="Product (e.g. Vermicompost)"
              value={fertForm.productName}
              onChange={(e) => setFertForm((p) => ({ ...p, productName: e.target.value }))}
              className="rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm col-span-2"
            />
            <input
              type="text"
              placeholder="Crop"
              value={fertForm.crop}
              onChange={(e) => setFertForm((p) => ({ ...p, crop: e.target.value }))}
              className="rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
            />
            <select
              value={fertForm.type}
              onChange={(e) => setFertForm((p) => ({ ...p, type: e.target.value as any }))}
              className="rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
            >
              <option value="NPK">NPK</option>
              <option value="Organic">Organic</option>
              <option value="Compost">Compost</option>
              <option value="Micronutrient">Micronutrient</option>
            </select>
            <input
              type="number"
              placeholder="Qty (kg)"
              value={fertForm.quantityKg}
              onChange={(e) => setFertForm((p) => ({ ...p, quantityKg: Number(e.target.value) }))}
              className="rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm font-mono"
            />
            <input
              type="number"
              placeholder="Cost (₹)"
              value={fertForm.costInr}
              onChange={(e) => setFertForm((p) => ({ ...p, costInr: Number(e.target.value) }))}
              className="rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm font-mono"
            />
            <button
              type="submit"
              className="col-span-2 rounded-lg bg-[#1F4D3A] py-2 text-xs font-semibold text-white hover:bg-[#163829] cursor-pointer"
            >
              Add Fertilizer Record
            </button>
          </form>

          <div className="divide-y divide-[#1F4D3A]/10">
            {fertilizerRecords.map((rec) => (
              <div key={rec.id} className="py-2.5 flex items-center justify-between text-xs">
                <div>
                  <p className="font-semibold text-[#1F4D3A]">
                    {rec.productName} ({rec.type})
                  </p>
                  <p className="text-[#8B674A] font-mono tabular-nums">
                    {rec.crop} · {rec.quantityKg} kg · ₹{rec.costInr} · {rec.date}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    setFertError(null);
                    try {
                      await apiFetch(`/api/fertilizer/${rec.id}`, { method: 'DELETE' });
                      onDeleteFertilizer(rec.id);
                    } catch (err: any) {
                      setFertError(err.message || 'Unable to delete fertilizer record.');
                    }
                  }}
                  aria-label={`Delete ${rec.productName}`}
                  className="p-1 text-[#27332C]/55 hover:text-[#C9784A] cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 space-y-4">
          <h2 className="font-display text-lg font-bold text-[#1F4D3A]">Seed Purchase & Supplier Records</h2>
          {seedError && <p className="text-xs font-medium text-[#C9784A]">{seedError}</p>}
          <form onSubmit={handleSaveSeed} className="grid grid-cols-2 gap-2.5 text-xs">
            <input
              type="text"
              placeholder="Crop"
              value={seedForm.crop}
              onChange={(e) => setSeedForm((p) => ({ ...p, crop: e.target.value }))}
              className="rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Variety"
              value={seedForm.variety}
              onChange={(e) => setSeedForm((p) => ({ ...p, variety: e.target.value }))}
              className="rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Supplier"
              value={seedForm.supplier}
              onChange={(e) => setSeedForm((p) => ({ ...p, supplier: e.target.value }))}
              className="rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm col-span-2"
            />
            <input
              type="number"
              placeholder="Qty (kg)"
              value={seedForm.quantityKg}
              onChange={(e) => setSeedForm((p) => ({ ...p, quantityKg: Number(e.target.value) }))}
              className="rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm font-mono"
            />
            <input
              type="number"
              placeholder="Cost (₹)"
              value={seedForm.costInr}
              onChange={(e) => setSeedForm((p) => ({ ...p, costInr: Number(e.target.value) }))}
              className="rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm font-mono"
            />
            <button
              type="submit"
              className="col-span-2 rounded-lg bg-[#1F4D3A] py-2 text-xs font-semibold text-white hover:bg-[#163829] cursor-pointer"
            >
              Add Seed Record
            </button>
          </form>

          <div className="divide-y divide-[#1F4D3A]/10">
            {seedRecords.map((s) => (
              <div key={s.id} className="py-2.5 text-xs">
                <p className="font-semibold text-[#1F4D3A]">
                  {s.crop} — {s.variety} ({s.quantityKg} kg)
                </p>
                <p className="text-[#8B674A] font-mono tabular-nums">
                  {s.supplier} · ₹{s.costInr} · {s.treated ? 'Seed treated' : 'Untreated'}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

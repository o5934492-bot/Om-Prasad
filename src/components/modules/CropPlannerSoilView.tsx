import React, { useState } from 'react';
import { Sprout, TestTube, Sparkles, Plus, Trash2, Info, Compass } from 'lucide-react';
import type { CropSuitabilityInput, FarmerProfile, IrrigationLog, SoilRecord } from '../../types/agri';
import { evaluateCropSuitability } from '../../utils/agriLogic';
import { apiFetch } from '../../utils/apiClient';
import { SoilHeatmapD3 } from '../soil/SoilHeatmapD3';

interface CropPlannerSoilViewProps {
  mode: 'crops' | 'soil';
  user: FarmerProfile;
  soilRecords: SoilRecord[];
  irrigationLogs?: IrrigationLog[];
  onAddSoil: (rec: SoilRecord) => void;
  onDeleteSoil: (id: string) => void;
  onOpenLandAdviser?: () => void;
}

export const CropPlannerSoilView: React.FC<CropPlannerSoilViewProps> = ({
  mode,
  user,
  soilRecords,
  irrigationLogs = [],
  onAddSoil,
  onDeleteSoil,
  onOpenLandAdviser,
}) => {
  const latestSoil = soilRecords[0];

  const [plannerInput, setPlannerInput] = useState<CropSuitabilityInput>({
    soilType: user.soilType || 'Loamy',
    ph: latestSoil?.ph ?? 7.1,
    nitrogen: latestSoil?.nitrogen ?? 210,
    phosphorus: latestSoil?.phosphorus ?? 22,
    potassium: latestSoil?.potassium ?? 190,
    season: 'Rabi',
    waterAvailability: user.irrigationAvailable ? 'Moderate' : 'Low',
    landAreaAcres: user.landArea || 2.5,
    budgetInr: 40000,
  });

  const [compareSelection, setCompareSelection] = useState<string[]>([]);
  const [aiAdvisory, setAiAdvisory] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const recommendations = evaluateCropSuitability(plannerInput);

  // Soil form state
  const [soilForm, setSoilForm] = useState({
    fieldName: 'North Canal Plot',
    date: new Date().toISOString().slice(0, 10),
    ph: 7.0,
    moisturePercent: 54,
    moistureSource: 'manual' as 'sensor' | 'manual',
    nitrogen: 210,
    phosphorus: 22,
    potassium: 195,
    organicCarbon: 0.55,
    texture: user.soilType || 'Loamy',
    source: 'laboratory' as 'laboratory' | 'manual',
    notes: '',
  });
  const [soilSaving, setSoilSaving] = useState(false);
  const [soilError, setSoilError] = useState<string | null>(null);

  const toggleCompare = (cropName: string) => {
    setCompareSelection((prev) =>
      prev.includes(cropName)
        ? prev.filter((c) => c !== cropName)
        : prev.length < 3
          ? [...prev, cropName]
          : prev,
    );
  };

  const handleAiSynthesis = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const res = await apiFetch<{ advisory: string }>('/api/ai/crop-recommend', {
        method: 'POST',
        body: JSON.stringify({
          ...plannerInput,
          district: user.district,
          state: user.state,
        }),
      });
      setAiAdvisory(res.advisory);
    } catch (err: any) {
      setAiError(err.message || 'Unable to generate AI crop synthesis.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSaveSoil = async (e: React.FormEvent) => {
    e.preventDefault();
    setSoilError(null);
    setSoilSaving(true);
    try {
      const res = await apiFetch<{ item: SoilRecord }>('/api/soil', {
        method: 'POST',
        body: JSON.stringify(soilForm),
      });
      onAddSoil(res.item);
      setSoilForm((p) => ({ ...p, notes: '' }));
    } catch (err: any) {
      setSoilError(err.message || 'Unable to save soil record.');
    } finally {
      setSoilSaving(false);
    }
  };

  const handleDeleteSoil = async (id: string) => {
    setSoilError(null);
    try {
      await apiFetch(`/api/soil/${id}`, { method: 'DELETE' });
      onDeleteSoil(id);
    } catch (err: any) {
      setSoilError(err.message || 'Unable to delete soil record.');
    }
  };

  if (mode === 'soil') {
    const active = soilRecords[0];
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#133427]">Soil Health &amp; Land Records</h1>
          <p className="text-sm text-[#1E2822]/75">
            Track laboratory Soil Health Card values, pH balance, root-zone moisture saturation, organic carbon, and nutrient deficiencies.
          </p>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-[#9E7827]/30 bg-[#FAF9F4] p-4 text-xs text-[#1E2822]/85">
          <Info className="w-4 h-4 text-[#9E7827] shrink-0 mt-0.5" />
          <span>
            Standard smartphone cameras cannot measure chemical Nitrogen, Phosphorus, or Potassium in soil. Always enter values from an accredited Soil Testing Lab, KVK Soil Health Card, or calibrated soil moisture &amp; pH sensor.
          </span>
        </div>

        <SoilHeatmapD3
          soilRecords={soilRecords}
          irrigationLogs={irrigationLogs}
          onSelectFieldForForm={(fieldName, texture) => {
            setSoilForm((p) => ({ ...p, fieldName, texture }));
            document.getElementById('soil-record-form')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }}
        />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            id="soil-record-form"
            onSubmit={handleSaveSoil}
            className="lg:col-span-5 rounded-2xl border border-[#133427]/15 bg-white p-5 space-y-3"
          >
            <h2 className="font-display text-lg font-bold text-[#133427]">Log Soil Test Results</h2>
            {soilError && <p className="text-xs font-medium text-[#C9784A]">{soilError}</p>}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label htmlFor="soil-field-name" className="block font-semibold text-[#133427] mb-1">Field Name</label>
                <input
                  id="soil-field-name"
                  type="text"
                  required
                  value={soilForm.fieldName}
                  onChange={(e) => setSoilForm((p) => ({ ...p, fieldName: e.target.value }))}
                  className="w-full rounded-lg border border-[#133427]/20 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="soil-test-date" className="block font-semibold text-[#133427] mb-1">Test Date</label>
                <input
                  id="soil-test-date"
                  type="date"
                  required
                  value={soilForm.date}
                  onChange={(e) => setSoilForm((p) => ({ ...p, date: e.target.value }))}
                  className="w-full rounded-lg border border-[#133427]/20 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label htmlFor="soil-ph-input" className="block font-semibold text-[#133427] mb-1">Soil pH (0–14)</label>
                <input
                  id="soil-ph-input"
                  type="number"
                  step="0.1"
                  min="0"
                  max="14"
                  required
                  value={soilForm.ph}
                  onChange={(e) => setSoilForm((p) => ({ ...p, ph: Number(e.target.value) }))}
                  className="w-full rounded-lg border border-[#133427]/20 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="soil-moisture-input" className="block font-semibold text-[#133427] mb-1">Soil Moisture (%)</label>
                <input
                  id="soil-moisture-input"
                  type="number"
                  step="1"
                  min="0"
                  max="100"
                  required
                  value={soilForm.moisturePercent}
                  onChange={(e) => setSoilForm((p) => ({ ...p, moisturePercent: Number(e.target.value) }))}
                  className="w-full rounded-lg border border-[#133427]/20 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="soil-oc-input" className="block font-semibold text-[#133427] mb-1">Organic Carbon (%)</label>
                <input
                  id="soil-oc-input"
                  type="number"
                  step="0.05"
                  min="0"
                  max="10"
                  value={soilForm.organicCarbon}
                  onChange={(e) => setSoilForm((p) => ({ ...p, organicCarbon: Number(e.target.value) }))}
                  className="w-full rounded-lg border border-[#133427]/20 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="soil-n-input" className="block font-semibold text-[#133427] mb-1">Nitrogen (kg/ha)</label>
                <input
                  id="soil-n-input"
                  type="number"
                  min="0"
                  value={soilForm.nitrogen}
                  onChange={(e) => setSoilForm((p) => ({ ...p, nitrogen: Number(e.target.value) }))}
                  className="w-full rounded-lg border border-[#133427]/20 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="soil-p-input" className="block font-semibold text-[#133427] mb-1">Phosphorus (kg/ha)</label>
                <input
                  id="soil-p-input"
                  type="number"
                  min="0"
                  value={soilForm.phosphorus}
                  onChange={(e) => setSoilForm((p) => ({ ...p, phosphorus: Number(e.target.value) }))}
                  className="w-full rounded-lg border border-[#133427]/20 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="soil-k-input" className="block font-semibold text-[#133427] mb-1">Potassium (kg/ha)</label>
                <input
                  id="soil-k-input"
                  type="number"
                  min="0"
                  value={soilForm.potassium}
                  onChange={(e) => setSoilForm((p) => ({ ...p, potassium: Number(e.target.value) }))}
                  className="w-full rounded-lg border border-[#133427]/20 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="soil-texture-select" className="block font-semibold text-[#133427] mb-1">Texture</label>
                <select
                  id="soil-texture-select"
                  value={soilForm.texture}
                  onChange={(e) => setSoilForm((p) => ({ ...p, texture: e.target.value }))}
                  className="w-full rounded-lg border border-[#133427]/20 px-3 py-2 text-sm"
                >
                  <option value="Loamy">Loamy</option>
                  <option value="Clay Loam">Clay Loam</option>
                  <option value="Sandy Loam">Sandy Loam</option>
                  <option value="Black Cotton">Black Cotton</option>
                  <option value="Alluvial">Alluvial</option>
                </select>
              </div>
              <div>
                <label htmlFor="soil-source-select" className="block font-semibold text-[#133427] mb-1">Test Source</label>
                <select
                  id="soil-source-select"
                  value={soilForm.source}
                  onChange={(e) => setSoilForm((p) => ({ ...p, source: e.target.value as 'laboratory' | 'manual' }))}
                  className="w-full rounded-lg border border-[#133427]/20 px-3 py-2 text-sm"
                >
                  <option value="laboratory">Accredited Lab / SHC</option>
                  <option value="manual">Field Sensor / Manual</option>
                </select>
              </div>
            </div>
            <button
              type="submit"
              disabled={soilSaving}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#133427] py-2.5 text-sm font-semibold text-[#FAF9F4] hover:bg-[#0C241C] cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#E5C77B]" />
              <span>{soilSaving ? 'Saving...' : 'Save Soil Record'}</span>
            </button>
          </form>

          <div className="lg:col-span-7 space-y-5">
            {active && (
              <div className="rounded-2xl border border-[#133427]/15 bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-lg font-bold text-[#133427]">
                    Latest Nutrient Profile · {active.fieldName}
                  </h2>
                  <span className="text-xs font-mono text-[#9E7827]">
                    pH {active.ph}
                    {typeof active.moisturePercent === 'number' ? ` · Moist ${active.moisturePercent}%` : ''} · OC {active.organicCarbon}%
                  </span>
                </div>
                <div className="mt-4 space-y-3">
                  {[
                    { label: 'Nitrogen (N)', val: active.nitrogen, target: 280, unit: 'kg/ha' },
                    { label: 'Phosphorus (P)', val: active.phosphorus, target: 35, unit: 'kg/ha' },
                    { label: 'Potassium (K)', val: active.potassium, target: 280, unit: 'kg/ha' },
                  ].map((item) => {
                    const pct = Math.min(100, Math.round((item.val / item.target) * 100));
                    return (
                      <div key={item.label}>
                        <div className="flex justify-between text-xs font-medium mb-1">
                          <span className="text-[#133427]">{item.label}</span>
                          <span className="font-mono text-[#1E2822]/80 tabular-nums">
                            {item.val} {item.unit} ({pct}% of medium benchmark)
                          </span>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-[#DCE8D5]">
                          <div
                            className="h-full rounded-full bg-[#133427] transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <p className="mt-4 text-xs text-[#1E2822]/80 leading-relaxed">
                  Guidance: {active.organicCarbon < 0.5 ? 'Low organic carbon — incorporate well-decomposed FYM/vermicompost or green manure (dhaincha) before next sowing.' : 'Organic carbon is in a moderate range — maintain crop residue mulching.'}
                </p>
              </div>
            )}

            <div className="rounded-2xl border border-[#133427]/15 bg-white p-5">
              <h3 className="font-display text-base font-bold text-[#133427]">Soil History ({soilRecords.length})</h3>
              <div className="mt-3 divide-y divide-[#133427]/10">
                {soilRecords.map((rec) => (
                  <div key={rec.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-semibold text-[#133427]">
                        {rec.fieldName} ({rec.texture})
                      </p>
                      <p className="text-[#9E7827] font-mono tabular-nums">
                        {rec.date} · pH {rec.ph}
                        {typeof rec.moisturePercent === 'number' ? ` · Moist ${rec.moisturePercent}%` : ''} · N:{rec.nitrogen} P:{rec.phosphorus} K:{rec.potassium}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteSoil(rec.id)}
                      aria-label={`Delete soil record for ${rec.fieldName}`}
                      className="p-1.5 text-[#1E2822]/60 hover:text-[#C9784A] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1F4D3A]">Smart Crop Recommendation</h1>
          <p className="text-sm text-[#27332C]/75">
            Compare crops by soil type, pH, season, water availability, and budget. Yield and revenue figures are agronomic estimates, not guarantees.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onOpenLandAdviser && (
            <button
              type="button"
              onClick={onOpenLandAdviser}
              className="inline-flex items-center gap-2 rounded-lg border border-[#1F4D3A]/25 bg-[#F8F6EF] px-4 py-2 text-xs font-semibold text-[#1F4D3A] hover:bg-[#DCE8D5]/60 cursor-pointer"
            >
              <Compass className="w-4 h-4 text-[#1F4D3A]" />
              <span>Analyze Land Photo (AI Adviser)</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleAiSynthesis}
            disabled={aiLoading}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163829] cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#6DAB72]" />
            <span>{aiLoading ? 'Analyzing...' : 'Get AI Seasonal Advisory'}</span>
          </button>
        </div>
      </div>

      {/* Inputs Bar */}
      <div className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3 text-xs">
        <div>
          <label className="block font-semibold text-[#1F4D3A] mb-1">Season</label>
          <select
            value={plannerInput.season}
            onChange={(e) => setPlannerInput((p) => ({ ...p, season: e.target.value as any }))}
            className="w-full rounded-lg border border-[#1F4D3A]/20 px-2.5 py-2 text-sm"
          >
            <option value="Rabi">Rabi (Winter)</option>
            <option value="Kharif">Kharif (Monsoon)</option>
            <option value="Zaid">Zaid (Summer)</option>
          </select>
        </div>
        <div>
          <label className="block font-semibold text-[#1F4D3A] mb-1">Soil Type</label>
          <select
            value={plannerInput.soilType}
            onChange={(e) => setPlannerInput((p) => ({ ...p, soilType: e.target.value }))}
            className="w-full rounded-lg border border-[#1F4D3A]/20 px-2.5 py-2 text-sm"
          >
            <option value="Loamy">Loamy</option>
            <option value="Sandy Loam">Sandy Loam</option>
            <option value="Clay Loam">Clay Loam</option>
            <option value="Alluvial">Alluvial</option>
            <option value="Black Cotton">Black Cotton</option>
          </select>
        </div>
        <div>
          <label className="block font-semibold text-[#1F4D3A] mb-1">Water Availability</label>
          <select
            value={plannerInput.waterAvailability}
            onChange={(e) => setPlannerInput((p) => ({ ...p, waterAvailability: e.target.value as any }))}
            className="w-full rounded-lg border border-[#1F4D3A]/20 px-2.5 py-2 text-sm"
          >
            <option value="Low">Low / Rainfed</option>
            <option value="Moderate">Moderate</option>
            <option value="High">High / Assured</option>
          </select>
        </div>
        <div>
          <label className="block font-semibold text-[#1F4D3A] mb-1">Soil pH</label>
          <input
            type="number"
            step="0.1"
            value={plannerInput.ph}
            onChange={(e) => setPlannerInput((p) => ({ ...p, ph: Number(e.target.value) }))}
            className="w-full rounded-lg border border-[#1F4D3A]/20 px-2.5 py-2 text-sm font-mono"
          />
        </div>
        <div>
          <label className="block font-semibold text-[#1F4D3A] mb-1">Area (Acres)</label>
          <input
            type="number"
            step="0.5"
            min="0.5"
            value={plannerInput.landAreaAcres}
            onChange={(e) => setPlannerInput((p) => ({ ...p, landAreaAcres: Number(e.target.value) }))}
            className="w-full rounded-lg border border-[#1F4D3A]/20 px-2.5 py-2 text-sm font-mono"
          />
        </div>
        <div>
          <label className="block font-semibold text-[#1F4D3A] mb-1">Budget (₹)</label>
          <input
            type="number"
            step="1000"
            value={plannerInput.budgetInr}
            onChange={(e) => setPlannerInput((p) => ({ ...p, budgetInr: Number(e.target.value) }))}
            className="w-full rounded-lg border border-[#1F4D3A]/20 px-2.5 py-2 text-sm font-mono"
          />
        </div>
      </div>

      {aiError && <p className="text-xs text-[#C9784A]">{aiError}</p>}
      {aiAdvisory && (
        <div className="rounded-2xl border border-[#6DAB72] bg-[#DCE8D5]/45 p-5 text-sm leading-relaxed text-[#1F4D3A] whitespace-pre-wrap">
          {aiAdvisory}
        </div>
      )}

      {/* Ranked Crop Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {recommendations.slice(0, 6).map((rec) => {
          const isCompared = compareSelection.includes(rec.crop);
          return (
            <div key={rec.crop} className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-display text-base font-bold text-[#1F4D3A]">{rec.crop}</h2>
                  <span className="font-mono text-xs font-bold text-[#1F4D3A] tabular-nums">
                    {rec.suitabilityScore}/100 fit
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#8B674A]">
                  {rec.sowingPeriod} · {rec.durationDays} days · Water: {rec.waterNeed}
                </p>
                <div className="mt-4 grid grid-cols-2 gap-2 text-xs rounded-xl bg-[#F8F6EF] p-3 border border-[#1F4D3A]/10">
                  <div>
                    <span className="text-[#8B674A]">Est. Cost</span>
                    <p className="font-mono font-semibold text-[#1F4D3A] tabular-nums">
                      ₹{rec.estimatedCostInr.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#8B674A]">Est. Yield</span>
                    <p className="font-mono font-semibold text-[#1F4D3A] tabular-nums">
                      {rec.expectedYieldQuintals}
                    </p>
                  </div>
                  <div className="col-span-2">
                    <span className="text-[#8B674A]">Est. Revenue Range</span>
                    <p className="font-mono font-semibold text-[#1F4D3A] tabular-nums">
                      {rec.estimatedRevenueRangeInr}
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-xs text-[#27332C]/75">
                  Watchouts: {rec.challenges.join(' · ')}
                </p>
              </div>

              <button
                type="button"
                onClick={() => toggleCompare(rec.crop)}
                className={`mt-4 w-full rounded-lg border py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  isCompared
                    ? 'border-[#1F4D3A] bg-[#1F4D3A] text-white'
                    : 'border-[#1F4D3A]/20 bg-[#F8F6EF] text-[#1F4D3A] hover:bg-[#DCE8D5]/50'
                }`}
              >
                {isCompared ? 'Selected for Comparison' : 'Compare Side-by-Side'}
              </button>
            </div>
          );
        })}
      </div>

      {compareSelection.length > 0 && (
        <div className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 overflow-x-auto">
          <h3 className="font-display text-base font-bold text-[#1F4D3A] mb-3">
            Side-by-Side Crop Comparison (Estimates)
          </h3>
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[#1F4D3A]/15 text-[#8B674A]">
                <th className="py-2">Metric</th>
                {compareSelection.map((name) => (
                  <th key={name} className="py-2 font-semibold text-[#1F4D3A]">{name}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1F4D3A]/10">
              {['sowingPeriod', 'durationDays', 'waterNeed', 'estimatedCostInr', 'expectedYieldQuintals', 'estimatedRevenueRangeInr'].map(
                (field) => (
                  <tr key={field}>
                    <td className="py-2 font-medium text-[#8B674A] capitalize">{field.replace(/([A-Z])/g, ' $1')}</td>
                    {compareSelection.map((name) => {
                      const item: any = recommendations.find((r) => r.crop === name);
                      const val = item?.[field];
                      return (
                        <td key={name} className="py-2 font-mono text-xs text-[#1F4D3A] tabular-nums">
                          {field === 'estimatedCostInr' ? `₹${Number(val).toLocaleString('en-IN')}` : val}
                        </td>
                      );
                    })}
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

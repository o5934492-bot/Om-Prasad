import React, { useState } from 'react';
import {
  Camera,
  Upload,
  Compass,
  Sprout,
  Award,
  Bug,
  ShieldCheck,
  Leaf,
  FlaskConical,
  Trash2,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import type { FarmerProfile, LandAdviserReport, Language } from '../../types/agri';
import { INDIAN_LOCATIONS } from '../../data/agriReferenceData';
import { apiFetch } from '../../utils/apiClient';
import { compressImageFile } from '../../utils/imageCompress';
import { validateUploadedFarmerPhotoDataUrl } from '../../utils/agriLogic';
import { AIScanAnimation } from '../animations/AIScanAnimation';

interface LandAdviserViewProps {
  user: FarmerProfile;
  language: Language;
  reports: LandAdviserReport[];
  onReportCreated: (report: LandAdviserReport) => void;
  onDeleteReport: (id: string) => void;
}

export const LandAdviserView: React.FC<LandAdviserViewProps> = ({
  user,
  language,
  reports,
  onReportCreated,
  onDeleteReport,
}) => {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string>('');
  const [stateVal, setStateVal] = useState(user.state || 'Haryana');
  const [districtVal, setDistrictVal] = useState(user.district || 'Karnal');
  const [season, setSeason] = useState<'Kharif' | 'Rabi' | 'Zaid'>('Kharif');
  const [landAreaAcres, setLandAreaAcres] = useState(String(user.landArea || 2));
  const [notes, setNotes] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeReport, setActiveReport] = useState<LandAdviserReport | null>(reports[0] ?? null);

  React.useEffect(() => {
    if (reports.length > 0 && (!activeReport || !reports.some((r) => r.id === activeReport.id))) {
      setActiveReport(reports[0]);
    } else if (reports.length === 0) {
      setActiveReport(null);
    }
  }, [reports, activeReport]);

  const stateOptions = Array.from(new Set(INDIAN_LOCATIONS.map((l) => l.state)));
  const districtOptions = INDIAN_LOCATIONS.filter((l) => l.state === stateVal);

  const handleLandPhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const compressed = await compressImageFile(file, 960, 0.82);
      const check = validateUploadedFarmerPhotoDataUrl(compressed.base64, {
        required: true,
        fileName: file.name,
      });
      if (!check.valid) {
        setError(check.reason || 'Please upload a genuine field photo from your device or camera.');
        return;
      }
      setSelectedImage(compressed.base64);
      setSelectedFileName(file.name);
    } catch (err: any) {
      setError(err?.message || 'Unable to process uploaded land photograph.');
    }
  };

  const handleAnalyzeLand = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedImage) {
      setError('Please upload or capture a clear photograph of your farm land first.');
      return;
    }
    setError(null);
    setAnalyzing(true);
    try {
      const res = await apiFetch<{ report: LandAdviserReport }>('/api/ai/land-adviser', {
        method: 'POST',
        body: JSON.stringify({
          imageBase64: selectedImage,
          fileName: selectedFileName,
          district: districtVal,
          state: stateVal,
          season,
          landAreaAcres: Number(landAreaAcres) || user.landArea || 2,
          notes,
          language,
        }),
      });
      setActiveReport(res.report);
      onReportCreated(res.report);
    } catch (err: any) {
      setError(err?.message || 'Unable to analyze farm land image right now.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleDelete = async (id: string) => {
    setError(null);
    try {
      await apiFetch(`/api/land-adviser/${id}`, { method: 'DELETE' });
      onDeleteReport(id);
      if (activeReport?.id === id) {
        setActiveReport(reports.find((r) => r.id !== id) ?? null);
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to delete land adviser report.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#1F4D3A]">AI Land Adviser</h1>
        <p className="text-sm text-[#27332C]/75">
          Upload a clear photo of your agricultural land. KISAN SETU inspects soil surface &amp; terrain cues, recommends suitable crops, highlights the #1 best crop, flags land-facing diseases, and provides step-by-step organic &amp; medicine guidelines.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Upload & Context Form */}
        <form
          onSubmit={handleAnalyzeLand}
          className="lg:col-span-5 rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 space-y-4 text-xs"
        >
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-[#1F4D3A]" />
            <h2 className="font-display text-base font-bold text-[#1F4D3A]">1. Field Photo &amp; Land Details</h2>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="land-state" className="block font-semibold text-[#1F4D3A] mb-1">
                State
              </label>
              <select
                id="land-state"
                value={stateVal}
                onChange={(e) => {
                  const nextState = e.target.value;
                  setStateVal(nextState);
                  const first = INDIAN_LOCATIONS.find((l) => l.state === nextState)?.district || '';
                  setDistrictVal(first);
                }}
                className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
              >
                {stateOptions.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="land-district" className="block font-semibold text-[#1F4D3A] mb-1">
                District
              </label>
              <select
                id="land-district"
                value={districtVal}
                onChange={(e) => setDistrictVal(e.target.value)}
                className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
              >
                {districtOptions.map((d) => (
                  <option key={d.district} value={d.district}>
                    {d.district}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="land-season" className="block font-semibold text-[#1F4D3A] mb-1">
                Upcoming Season
              </label>
              <select
                id="land-season"
                value={season}
                onChange={(e) => setSeason(e.target.value as 'Kharif' | 'Rabi' | 'Zaid')}
                className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
              >
                <option value="Kharif">Kharif (Monsoon)</option>
                <option value="Rabi">Rabi (Winter)</option>
                <option value="Zaid">Zaid (Summer)</option>
              </select>
            </div>
            <div>
              <label htmlFor="land-acres" className="block font-semibold text-[#1F4D3A] mb-1">
                Plot Area (Acres)
              </label>
              <input
                id="land-acres"
                type="number"
                step="0.5"
                min="0.2"
                value={landAreaAcres}
                onChange={(e) => setLandAreaAcres(e.target.value)}
                className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>

          <div>
            <label htmlFor="land-notes" className="block font-semibold text-[#1F4D3A] mb-1">
              Land Observations (Optional)
            </label>
            <textarea
              id="land-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Water stagnates near east bund, previous crop was paddy, slight white crust..."
              className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-3">
            <label className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg border border-[#1F4D3A]/25 bg-[#F8F6EF] px-4 py-2.5 text-xs font-semibold text-[#1F4D3A] hover:bg-[#DCE8D5]/60 cursor-pointer">
              <Camera className="w-4 h-4" />
              <span>Capture Field</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => void handleLandPhotoSelect(e)}
                className="hidden"
              />
            </label>
            <label className="flex-1 inline-flex items-center justify-center gap-2 rounded-lg border border-[#1F4D3A]/25 bg-[#F8F6EF] px-4 py-2.5 text-xs font-semibold text-[#1F4D3A] hover:bg-[#DCE8D5]/60 cursor-pointer">
              <Upload className="w-4 h-4" />
              <span>Upload Land Photo</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => void handleLandPhotoSelect(e)}
                className="hidden"
              />
            </label>
          </div>

          {selectedImage ? (
            <AIScanAnimation
              imageUrl={selectedImage}
              isScanning={analyzing}
              statusText="Inspecting soil surface, drainage, best crop & disease risks..."
            />
          ) : (
            <div className="rounded-xl border border-dashed border-[#1F4D3A]/25 bg-[#F8F6EF]/60 p-8 text-center text-xs text-[#27332C]/70">
              Take a daylight photo showing the soil surface, field slope, and any drainage or crop residue. Google or stock photos are blocked.
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-[#C9784A]/40 bg-[#C9784A]/12 px-3.5 py-2.5 text-xs font-medium text-[#8B4722]"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={analyzing || !selectedImage}
            className="w-full rounded-lg bg-[#1F4D3A] py-3 text-sm font-semibold text-white hover:bg-[#163829] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {analyzing ? 'Analyzing Land & Building Action Plan...' : 'Analyze Land & Recommend Best Crop'}
          </button>
        </form>

        {/* Right Structured Results Panel */}
        <div className="lg:col-span-7 space-y-5">
          {!activeReport ? (
            <div className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-8 text-center space-y-3">
              <Compass className="w-10 h-10 text-[#6DAB72] mx-auto" />
              <h2 className="font-display text-lg font-bold text-[#1F4D3A]">
                Ready for Visual Field Inspection
              </h2>
              <p className="text-sm text-[#27332C]/75 max-w-md mx-auto">
                Upload your field photograph on the left to get the #1 best crop choice for your land, likely land-facing diseases, prevention steps, and step-by-step organic &amp; medicine guidelines.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Highlighted #1 Best Crop Choice */}
              <div className="rounded-2xl border-2 border-[#6DAB72] bg-gradient-to-br from-[#1F4D3A] to-[#143326] p-5 text-[#F8F6EF] shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#F4D58D]">
                    <Award className="w-4 h-4 text-[#F4D58D]" />
                    #1 Best Crop Choice For Your Land ({activeReport.season})
                  </span>
                  <span className="font-mono text-[11px] text-[#DCE8D5]">
                    {activeReport.district}, {activeReport.state}
                  </span>
                </div>
                <h2 className="mt-2 font-display text-2xl font-bold text-white">
                  {activeReport.bestCropChoice.crop}
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-[#DCE8D5]">
                  {activeReport.bestCropChoice.whyBest}
                </p>
                <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-white/10 p-3 text-xs">
                  <div>
                    <span className="text-[#F4D58D] font-semibold">Best Sowing Window</span>
                    <p className="mt-0.5 text-white">{activeReport.bestCropChoice.sowingWindow}</p>
                  </div>
                  <div>
                    <span className="text-[#F4D58D] font-semibold">Core Management Summary</span>
                    <p className="mt-0.5 text-white">{activeReport.bestCropChoice.careSummary}</p>
                  </div>
                </div>
              </div>

              {/* Land & Soil Visual Condition */}
              <div className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 space-y-3 text-xs">
                <h3 className="font-display text-base font-bold text-[#1F4D3A]">
                  Visual Land &amp; Soil Assessment
                </h3>
                <p className="text-sm text-[#27332C]/85 leading-relaxed">
                  {activeReport.landConditionSummary}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div className="rounded-xl bg-[#F8F6EF] p-3 border border-[#1F4D3A]/10">
                    <p className="font-semibold text-[#8B674A]">Soil Surface Appearance</p>
                    <p className="mt-1 text-[#27332C]/85">{activeReport.soilAppearance}</p>
                  </div>
                  <div className="rounded-xl bg-[#F8F6EF] p-3 border border-[#1F4D3A]/10">
                    <p className="font-semibold text-[#8B674A]">Moisture &amp; Drainage Cues</p>
                    <p className="mt-1 text-[#27332C]/85">{activeReport.moistureAndDrainage}</p>
                  </div>
                </div>
              </div>

              {/* Suitable Crops List */}
              <div className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <Sprout className="w-4 h-4 text-[#1F4D3A]" />
                  <h3 className="font-display text-base font-bold text-[#1F4D3A]">
                    Recommended Suitable Crops
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  {activeReport.recommendedCrops.map((crop) => (
                    <div
                      key={crop.crop}
                      className="rounded-xl border border-[#1F4D3A]/12 bg-[#F8F6EF]/70 p-3.5 space-y-1.5"
                    >
                      <p className="font-display text-sm font-bold text-[#1F4D3A]">{crop.crop}</p>
                      <p className="text-[11px] font-mono text-[#8B674A]">
                        Water: {crop.waterNeed} · {crop.expectedDurationDays}
                      </p>
                      <p className="text-[#27332C]/80 leading-relaxed">{crop.suitabilityReason}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Land-Facing Diseases & Prevention */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-[#C9784A]/35 bg-white p-5 space-y-3 text-xs">
                  <div className="flex items-center gap-2">
                    <Bug className="w-4 h-4 text-[#C9784A]" />
                    <h3 className="font-display text-base font-bold text-[#1F4D3A]">
                      Land-Facing Diseases &amp; Risks
                    </h3>
                  </div>
                  <div className="space-y-2.5">
                    {activeReport.landFacingDiseases.map((dis) => (
                      <div
                        key={dis.diseaseName}
                        className="rounded-xl border border-[#C9784A]/25 bg-[#F8F6EF] p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#1F4D3A]">{dis.diseaseName}</span>
                          <span
                            className={`font-mono text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                              dis.riskLevel === 'High'
                                ? 'bg-red-100 text-red-800'
                                : dis.riskLevel === 'Moderate'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-[#DCE8D5] text-[#1F4D3A]'
                            }`}
                          >
                            {dis.riskLevel} Risk
                          </span>
                        </div>
                        <p className="mt-1 text-[#27332C]/80">{dis.triggersOnThisLand}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 space-y-3 text-xs">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#1F4D3A]" />
                    <h3 className="font-display text-base font-bold text-[#1F4D3A]">
                      How To Prevent These Diseases
                    </h3>
                  </div>
                  <ul className="space-y-2">
                    {activeReport.preventionMethods.map((prev, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-[#27332C]/85 leading-relaxed">
                        <CheckCircle2 className="w-4 h-4 text-[#6DAB72] shrink-0 mt-0.5" />
                        <span>{prev}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Organic Methods (Step-by-Step Guidelines) */}
              <div className="rounded-2xl border border-[#6DAB72]/45 bg-[#DCE8D5]/25 p-5 space-y-3 text-xs">
                <div className="flex items-center gap-2">
                  <Leaf className="w-4 h-4 text-[#1F4D3A]" />
                  <h3 className="font-display text-base font-bold text-[#1F4D3A]">
                    Organic Methods — Step-by-Step Guidelines
                  </h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {activeReport.organicMethodsStepByStep.map((method) => (
                    <div key={method.title} className="rounded-xl border border-[#1F4D3A]/12 bg-white p-4 space-y-2">
                      <h4 className="font-display text-sm font-bold text-[#1F4D3A]">{method.title}</h4>
                      <ol className="list-decimal pl-4 space-y-1.5 text-[#27332C]/85 leading-relaxed">
                        {method.steps.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ol>
                    </div>
                  ))}
                </div>
              </div>

              {/* Best Medicines & Treatments (Step-by-Step Guidelines + PPE Safety) */}
              <div className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 space-y-3 text-xs">
                <div className="flex items-center gap-2">
                  <FlaskConical className="w-4 h-4 text-[#8B674A]" />
                  <h3 className="font-display text-base font-bold text-[#1F4D3A]">
                    Best Medicines &amp; Treatments — Step-by-Step Guidelines
                  </h3>
                </div>
                <div className="space-y-3">
                  {activeReport.medicinesAndTreatmentsStepByStep.map((med) => (
                    <div key={med.name} className="rounded-xl border border-[#1F4D3A]/12 bg-[#F8F6EF]/70 p-4 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="font-display text-sm font-bold text-[#1F4D3A]">{med.name}</h4>
                        <span className="text-[11px] font-semibold text-[#8B674A]">
                          Targets: {med.targetDisease}
                        </span>
                      </div>
                      <ol className="list-decimal pl-4 space-y-1 text-[#27332C]/85 leading-relaxed">
                        {med.steps.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ol>
                      <div className="flex items-start gap-2 rounded-lg bg-[#C9784A]/12 px-3 py-2 text-[11px] text-[#8B4722]">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>
                          <strong>Safety &amp; PPE:</strong> {med.ppeNote}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {activeReport.requiresLabOrKvkCheck && (
                  <p className="pt-1 text-[11px] text-[#8B674A]">
                    Note: Visual assessment cannot replace chemical soil NPK testing. Confirm exact pesticide dosage with your nearest Krishi Vigyan Kendra (KVK) before spraying.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Saved Land Adviser History */}
          {reports.length > 0 && (
            <div className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 space-y-3">
              <h3 className="font-display text-base font-bold text-[#1F4D3A]">Saved Land Scans</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {reports.map((rep) => (
                  <div
                    key={rep.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3 ${
                      activeReport?.id === rep.id
                        ? 'border-[#1F4D3A] bg-[#DCE8D5]/35'
                        : 'border-[#1F4D3A]/12 bg-[#F8F6EF]/50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveReport(rep)}
                      className="flex items-center gap-3 text-left min-w-0 flex-1 cursor-pointer"
                    >
                      {rep.imageDataUrl && (
                        <img
                          src={rep.imageDataUrl}
                          alt={`${rep.district} land scan`}
                          className="h-11 w-11 rounded-lg object-cover shrink-0"
                        />
                      )}
                      <div className="min-w-0">
                        <p className="font-bold text-[#1F4D3A] truncate">
                          Best: {rep.bestCropChoice?.crop || 'Land Report'}
                        </p>
                        <p className="text-[11px] text-[#8B674A] truncate">
                          {rep.district}, {rep.state} · {rep.season}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDelete(rep.id)}
                      aria-label={`Delete land report ${rep.id}`}
                      className="rounded-lg p-1.5 text-[#C9784A] hover:bg-[#C9784A]/10 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import { Camera, Upload, AlertCircle, ShieldAlert, CheckCircle2, Zap, Leaf } from 'lucide-react';
import type { DiseaseReport, Language } from '../../types/agri';
import { getTranslations } from '../../data/translations';
import { AIScanAnimation } from '../animations/AIScanAnimation';
import { apiFetch } from '../../utils/apiClient';
import { compressImageFile } from '../../utils/imageCompress';

interface AICropDoctorViewProps {
  language: Language;
  reports: DiseaseReport[];
  onReportCreated: (report: DiseaseReport) => void;
}

function healthStatusStyles(status?: DiseaseReport['healthStatus']) {
  if (status === 'Healthy') return 'bg-[#DCE8D5] text-[#1F4D3A] border-[#6DAB72]';
  if (status === 'Mild Stress') return 'bg-[#E9B949]/20 text-[#6F4E11] border-[#E9B949]/50';
  if (status === 'Moderate Disease Risk') return 'bg-[#C9784A]/15 text-[#8B4722] border-[#C9784A]/40';
  if (status === 'Severe Outbreak') return 'bg-red-100 text-red-900 border-red-300';
  return 'bg-[#F8F6EF] text-[#8B674A] border-[#1F4D3A]/20';
}

export const AICropDoctorView: React.FC<AICropDoctorViewProps> = ({
  language,
  reports,
  onReportCreated,
}) => {
  const t = getTranslations(language);
  const [crop, setCrop] = useState('Wheat');
  const [plantPart, setPlantPart] = useState('Leaf');
  const [imageData, setImageData] = useState<{ base64: string; mimeType: string } | null>(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeReport, setActiveReport] = useState<DiseaseReport | null>(reports[0] ?? null);

  useEffect(() => {
    setActiveReport((current) => {
      if (current && reports.some((r) => r.id === current.id)) {
        return current;
      }
      return reports[0] ?? null;
    });
  }, [reports]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const compressed = await compressImageFile(file, 1024, 0.82);
      setImageData(compressed);
    } catch (err: any) {
      setError(err?.message || 'Could not process the selected image.');
    }
  };

  const handleAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageData) {
      setError('Please upload or capture a clear photograph of the plant part first.');
      return;
    }
    setError(null);
    setScanning(true);

    try {
      const res = await apiFetch<{ report: DiseaseReport }>('/api/ai/crop-doctor', {
        method: 'POST',
        body: JSON.stringify({
          crop,
          plantPart,
          imageBase64: imageData.base64,
          mimeType: imageData.mimeType,
          language,
        }),
      });
      setActiveReport(res.report);
      onReportCreated(res.report);
    } catch (err: any) {
      setError(err.message || 'Could not complete vision analysis.');
    } finally {
      setScanning(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1F4D3A]">{t.aiDoctorTitle}</h1>
          <p className="text-sm text-[#27332C]/75">
            Automatic photo compression + fast Gemini Vision delivers clinical, predictable diagnosis sections.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#1F4D3A]/15 bg-white px-3 py-1.5 text-xs font-semibold text-[#1F4D3A]">
          <Zap className="w-3.5 h-3.5 text-[#6DAB72]" /> High-Speed Clinical Scan
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Upload & Scan Panel */}
        <form
          onSubmit={handleAnalyze}
          className="lg:col-span-5 rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 sm:p-6 space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="doc-crop" className="block text-xs font-semibold text-[#1F4D3A] mb-1">
                Crop Type
              </label>
              <select
                id="doc-crop"
                value={crop}
                onChange={(e) => setCrop(e.target.value)}
                className="w-full rounded-lg border border-[#1F4D3A]/20 bg-[#F8F6EF]/60 px-3 py-2 text-sm"
              >
                <option value="Wheat">Wheat</option>
                <option value="Rice">Rice / Paddy</option>
                <option value="Tomato">Tomato</option>
                <option value="Potato">Potato</option>
                <option value="Mustard">Mustard</option>
                <option value="Cotton">Cotton</option>
                <option value="Maize">Maize</option>
                <option value="Other">Other Crop</option>
              </select>
            </div>
            <div>
              <label htmlFor="doc-part" className="block text-xs font-semibold text-[#1F4D3A] mb-1">
                Plant Part
              </label>
              <select
                id="doc-part"
                value={plantPart}
                onChange={(e) => setPlantPart(e.target.value)}
                className="w-full rounded-lg border border-[#1F4D3A]/20 bg-[#F8F6EF]/60 px-3 py-2 text-sm"
              >
                <option value="Leaf">Leaf</option>
                <option value="Stem">Stem</option>
                <option value="Fruit / Pod">Fruit / Pod</option>
                <option value="Root">Root</option>
              </select>
            </div>
          </div>

          {imageData ? (
            <AIScanAnimation
              imageUrl={imageData.base64}
              isScanning={scanning}
              statusText={t.aiExaminingText}
            />
          ) : (
            <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-[#1F4D3A]/25 bg-[#F8F6EF]/70 p-8 text-center">
              <Camera className="w-8 h-8 text-[#1F4D3A]/60" />
              <p className="mt-2 text-sm font-semibold text-[#1F4D3A]">
                Take or upload a plant photo
              </p>
              <p className="mt-1 text-xs text-[#27332C]/70">
                Images are optimized automatically on your device for faster AI scanning.
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <label className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#1F4D3A]/25 bg-[#F8F6EF] px-3 py-2.5 text-xs font-semibold text-[#1F4D3A] hover:bg-[#DCE8D5]/50 cursor-pointer">
              <Upload className="w-4 h-4" />
              <span>Upload Gallery</span>
              <input type="file" accept="image/*" onChange={(e) => void handleFileChange(e)} className="hidden" />
            </label>
            <label className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#1F4D3A]/25 bg-[#F8F6EF] px-3 py-2.5 text-xs font-semibold text-[#1F4D3A] hover:bg-[#DCE8D5]/50 cursor-pointer">
              <Camera className="w-4 h-4" />
              <span>Use Camera</span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => void handleFileChange(e)}
                className="hidden"
              />
            </label>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-lg bg-[#C9784A]/15 border border-[#C9784A]/40 p-3 text-xs text-[#8B4722]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={scanning || !imageData}
            className="w-full rounded-lg bg-[#1F4D3A] py-3 text-sm font-semibold text-white hover:bg-[#163829] disabled:opacity-50 transition-colors cursor-pointer"
          >
            {scanning ? t.aiExaminingText : 'Analyze Crop Image'}
          </button>
        </form>

        {/* Predictable Clinical Results Panel */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 sm:p-6">
            <h2 className="font-display text-lg font-bold text-[#1F4D3A]">Clinical Inspection Report</h2>
            {!activeReport ? (
              <p className="mt-3 text-sm text-[#27332C]/75">
                Upload a crop photo and run inspection to view standardized health status, severity level, symptoms, causes, organic care, chemical PPE safety notes, and next actions.
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="rounded-xl bg-[#F8F6EF] p-4 border border-[#1F4D3A]/12 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-medium text-[#8B674A]">
                      {activeReport.crop} · {activeReport.plantPart} · {activeReport.confidenceLabel}
                    </p>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {activeReport.healthStatus && (
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${healthStatusStyles(activeReport.healthStatus)}`}
                        >
                          {activeReport.healthStatus}
                        </span>
                      )}
                      {activeReport.severityLevel && (
                        <span className="rounded-md border border-[#1F4D3A]/15 bg-white px-2 py-0.5 text-[11px] font-mono font-semibold text-[#1F4D3A]">
                          Severity: {activeReport.severityLevel}
                        </span>
                      )}
                    </div>
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#1F4D3A]">
                    {activeReport.possibleCondition}
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="rounded-xl border border-[#1F4D3A]/10 p-4">
                    <h4 className="font-semibold text-[#1F4D3A]">1. Visible Symptoms</h4>
                    <ul className="mt-2 space-y-1.5 list-disc pl-4 text-[#27332C]/80">
                      {activeReport.symptoms.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-xl border border-[#1F4D3A]/10 p-4">
                    <h4 className="font-semibold text-[#1F4D3A]">2. Likely Causes</h4>
                    <ul className="mt-2 space-y-1.5 list-disc pl-4 text-[#27332C]/80">
                      {activeReport.causes.map((c, i) => (
                        <li key={i}>{c}</li>
                      ))}
                    </ul>
                  </div>
                  {activeReport.organicTreatment && activeReport.organicTreatment.length > 0 && (
                    <div className="rounded-xl border border-[#6DAB72]/35 bg-[#DCE8D5]/25 p-4">
                      <h4 className="font-semibold text-[#1F4D3A] flex items-center gap-1.5">
                        <Leaf className="w-3.5 h-3.5 text-[#6DAB72]" />
                        3. Organic & Cultural Care
                      </h4>
                      <ul className="mt-2 space-y-1.5 list-disc pl-4 text-[#27332C]/85">
                        {activeReport.organicTreatment.map((o, i) => (
                          <li key={i}>{o}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {activeReport.chemicalCareWithPpe && activeReport.chemicalCareWithPpe.length > 0 && (
                    <div className="rounded-xl border border-[#C9784A]/30 bg-[#C9784A]/5 p-4">
                      <h4 className="font-semibold text-[#8B4722]">4. Chemical Care & PPE Safety</h4>
                      <ul className="mt-2 space-y-1.5 list-disc pl-4 text-[#27332C]/85">
                        {activeReport.chemicalCareWithPpe.map((c, i) => (
                          <li key={i}>{c}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <div className="rounded-xl border border-[#1F4D3A]/10 p-4">
                    <h4 className="font-semibold text-[#1F4D3A]">5. Prevention Measures</h4>
                    <ul className="mt-2 space-y-1.5 list-disc pl-4 text-[#27332C]/80">
                      {activeReport.prevention.map((p, i) => (
                        <li key={i}>{p}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-xl border border-[#1F4D3A]/10 p-4">
                    <h4 className="font-semibold text-[#1F4D3A]">6. Immediate Next Steps</h4>
                    <ul className="mt-2 space-y-1.5 list-disc pl-4 text-[#27332C]/80">
                      {activeReport.nextSteps.map((n, i) => (
                        <li key={i}>{n}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 rounded-xl bg-[#DCE8D5]/60 p-3.5 text-xs text-[#1F4D3A]">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#8B674A]" />
                  <span>
                    {activeReport.requiresExpertVerification
                      ? 'Expert verification recommended: Confirm with your local Krishi Vigyan Kendra (KVK) or agriculture officer before applying chemical sprays.'
                      : 'Visual screening complete. Continue monitoring crop leaves over the next 3–5 days.'}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Diagnosis History */}
          <div className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 sm:p-6">
            <h3 className="font-display text-base font-bold text-[#1F4D3A]">Saved Diagnosis History</h3>
            {reports.length === 0 ? (
              <p className="mt-2 text-xs text-[#27332C]/70">No crop scans recorded yet.</p>
            ) : (
              <div className="mt-3 divide-y divide-[#1F4D3A]/10">
                {reports.map((rep) => (
                  <button
                    key={rep.id}
                    type="button"
                    onClick={() => setActiveReport(rep)}
                    className="w-full py-3 flex items-center justify-between text-left hover:bg-[#F8F6EF]/60 px-2 rounded-lg cursor-pointer"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#1F4D3A]">{rep.possibleCondition}</p>
                      <p className="text-xs text-[#8B674A]">
                        {rep.crop} · {rep.plantPart} · {rep.severityLevel || 'Assessed'} · {new Date(rep.createdAt).toLocaleDateString('en-IN')}
                      </p>
                    </div>
                    <CheckCircle2 className="w-4 h-4 text-[#6DAB72]" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

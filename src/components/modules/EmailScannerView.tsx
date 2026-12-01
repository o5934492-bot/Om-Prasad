import React, { useMemo, useRef, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileUp,
  MailCheck,
  PhoneCall,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { apiFetch } from '../../utils/apiClient';
import { analyzeEmailHeuristics, parseRawEmailText } from '../../utils/emailScannerLogic';
import { deleteEmailScanFromFirestore, syncEmailScanToFirestore } from '../../lib/firebase';
import type { EmailScanReport, Language } from '../../types/agri';

interface EmailScannerViewProps {
  language: Language;
  emailScans: EmailScanReport[];
  onScanCreated: (report: EmailScanReport) => void;
  onScanDeleted: (id: string) => void;
}

const SAMPLE_SCAM_EMAIL = `From: "PM-KISAN Verification Cell" <pmkisan.bonus.desk@gmail.com>
Reply-To: claim-fee@fastpayout-kisan.xyz
Subject: URGENT: PM-KISAN 18th Installment Blocked — Complete KYC within 24 Hours
Content-Disposition: attachment; filename="PMKISAN_KYC_Form.apk"

Dear Farmer,
Your PM-KISAN subsidy installment of Rs. 2,000 has been put on hold due to expired Aadhaar eKYC.
Pay Rs. 250 registration fee via UPI collect and enter your OTP on https://pmkisan-kyc-update.top/verify within 24 hours or your account will be permanently suspended.`;

const SAMPLE_SAFE_EMAIL = `From: "KVK Karnal Extension Unit" <advisory@icar.org.in>
Subject: Rabi Wheat CRI Irrigation & Yellow Rust Vigilance Advisory

Dear Farmer Partner,
Weather forecast indicates clear dry skies across Karnal district for the next 5 days. If your wheat crop has reached the 21-day Crown Root Initiation (CRI) stage, apply light irrigation and inspect lower leaf blades for yellow rust pustules.
Read full district bulletins anytime at https://icar.org.in or contact your nearest Krishi Vigyan Kendra.`;

export const EmailScannerView: React.FC<EmailScannerViewProps> = ({
  language,
  emailScans,
  onScanCreated,
  onScanDeleted,
}) => {
  const [senderName, setSenderName] = useState('');
  const [senderEmail, setSenderEmail] = useState('');
  const [replyTo, setReplyTo] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [rawEml, setRawEml] = useState('');
  const [attachmentNames, setAttachmentNames] = useState<string[]>([]);
  const [scanning, setScanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedReport, setSelectedReport] = useState<EmailScanReport | null>(emailScans[0] || null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const liveHeuristics = useMemo(() => {
    if (!subject.trim() && !body.trim() && !rawEml.trim()) return null;
    return analyzeEmailHeuristics({
      senderName,
      senderEmail,
      replyTo,
      subject,
      body,
      rawEml,
      attachments: attachmentNames,
    });
  }, [senderName, senderEmail, replyTo, subject, body, rawEml, attachmentNames]);

  const loadSample = (rawText: string) => {
    const parsed = parseRawEmailText(rawText);
    setRawEml(rawText);
    setSenderName(parsed.senderName);
    setSenderEmail(parsed.senderEmail);
    setReplyTo(parsed.replyTo);
    setSubject(parsed.subject);
    setBody(parsed.body);
    setAttachmentNames(parsed.attachments);
    setErrorMsg(null);
  };

  const handleEmlFileUpload = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 512 * 1024) {
      setErrorMsg('Please upload an .eml or .txt email file smaller than 512 KB.');
      return;
    }
    const text = await file.text();
    loadSample(text);
  };

  const handleRunScan = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!subject.trim() && !body.trim() && !rawEml.trim()) {
      setErrorMsg('Paste the email message or upload an .eml file to inspect it.');
      return;
    }

    setScanning(true);
    try {
      const data = await apiFetch<{ report: EmailScanReport }>('/api/ai/email-scanner', {
        method: 'POST',
        body: JSON.stringify({
          senderName: senderName.trim(),
          senderEmail: senderEmail.trim(),
          replyTo: replyTo.trim(),
          subject: subject.trim(),
          body: body.trim(),
          rawEml: rawEml.trim(),
          attachments: attachmentNames,
          language,
        }),
      });
      onScanCreated(data.report);
      setSelectedReport(data.report);
      syncEmailScanToFirestore(data.report).catch(() => {});
    } catch (err: any) {
      setErrorMsg(err?.message || 'Email security scan failed. Please try again.');
    } finally {
      setScanning(false);
    }
  };

  const handleDeleteScan = async (id: string) => {
    try {
      await apiFetch(`/api/ai/email-scanner/${id}`, { method: 'DELETE' });
      onScanDeleted(id);
      deleteEmailScanFromFirestore(id).catch(() => {});
      if (selectedReport?.id === id) {
        setSelectedReport(emailScans.find((s) => s.id !== id) || null);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Could not remove scan record.');
    }
  };

  const verdictBadge = (verdict: EmailScanReport['verdict']) => {
    if (verdict === 'High-Risk Scam') {
      return 'bg-red-100 text-red-900 border-red-300';
    }
    if (verdict === 'Suspicious') {
      return 'bg-amber-100 text-amber-900 border-amber-300';
    }
    return 'bg-emerald-100 text-emerald-900 border-emerald-300';
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl bg-gradient-to-br from-[#0C241C] via-[#163E2E] to-[#1F4D3A] p-6 text-[#F8F6EF] shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0">
              <MailCheck className="w-6 h-6 text-[#F4D58D]" aria-hidden="true" />
            </div>
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F4D58D]">
                KISAN SETU Cyber Shield
              </span>
              <h1 className="font-display text-2xl font-bold mt-0.5">
                AI Email Scam &amp; Phishing Scanner
              </h1>
              <p className="text-sm text-[#DCE8D5] mt-1 max-w-2xl">
                Check suspicious PM-KISAN, KCC bank KYC, crop buyer advance-fee, or subsidy emails before clicking any link or sharing Aadhaar/OTP.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => loadSample(SAMPLE_SCAM_EMAIL)}
              className="rounded-lg border border-red-300/40 bg-red-500/20 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500/30 transition-colors cursor-pointer"
            >
              Load Test Example: Scam Email
            </button>
            <button
              type="button"
              onClick={() => loadSample(SAMPLE_SAFE_EMAIL)}
              className="rounded-lg border border-emerald-300/40 bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500/30 transition-colors cursor-pointer"
            >
              Load Test Example: Safe KVK Notice
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Email Inspector Input Form */}
        <form
          onSubmit={handleRunScan}
          className="lg:col-span-6 rounded-2xl bg-white border border-[#163E2E]/10 p-6 shadow-sm space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-[#163E2E]">
              Inspect Received Email
            </h2>
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".eml,.txt,message/rfc822,text/plain"
                className="hidden"
                onChange={(e) => handleEmlFileUpload(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#163E2E]/20 bg-[#EDF3EB]/60 px-3 py-1.5 text-xs font-semibold text-[#163E2E] hover:bg-[#EDF3EB] transition-colors cursor-pointer"
              >
                <FileUp className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Upload .eml / .txt</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#163E2E] mb-1">
                Sender Name
              </label>
              <input
                type="text"
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="e.g. PM-KISAN Desk / Buyer Name"
                className="w-full rounded-lg border border-[#163E2E]/20 px-3 py-2 text-sm focus:border-[#163E2E] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#163E2E] mb-1">
                Sender Email Address
              </label>
              <input
                type="text"
                value={senderEmail}
                onChange={(e) => setSenderEmail(e.target.value)}
                placeholder="e.g. alerts@example.com"
                className="w-full rounded-lg border border-[#163E2E]/20 px-3 py-2 text-sm focus:border-[#163E2E] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#163E2E] mb-1">
                Email Subject *
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Subject line of the email"
                className="w-full rounded-lg border border-[#163E2E]/20 px-3 py-2 text-sm focus:border-[#163E2E] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#163E2E] mb-1">
                Reply-To Email (Optional)
              </label>
              <input
                type="text"
                value={replyTo}
                onChange={(e) => setReplyTo(e.target.value)}
                placeholder="If different from sender email"
                className="w-full rounded-lg border border-[#163E2E]/20 px-3 py-2 text-sm focus:border-[#163E2E] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#163E2E] mb-1">
              Email Body / Full Raw Message *
            </label>
            <textarea
              rows={7}
              value={body}
              onChange={(e) => {
                setBody(e.target.value);
                if (!rawEml) setRawEml('');
              }}
              placeholder="Paste the full email text, links, and any payment/KYC instructions here..."
              className="w-full rounded-lg border border-[#163E2E]/20 px-3 py-2 text-sm focus:border-[#163E2E] focus:outline-none"
            />
          </div>

          {attachmentNames.length > 0 && (
            <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">
              Detected attachment(s): <strong>{attachmentNames.join(', ')}</strong>
            </div>
          )}

          {liveHeuristics && liveHeuristics.flags.length > 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-3 text-xs text-amber-950">
              <div className="flex items-center justify-between font-semibold">
                <span>Instant Pre-Scan Risk Signals ({liveHeuristics.flags.length})</span>
                <span className="font-mono">{liveHeuristics.heuristicScore}/100</span>
              </div>
              <p className="mt-1 text-[#27332C]/80">
                Top trigger: {liveHeuristics.flags[0].title}
              </p>
            </div>
          )}

          {errorMsg && (
            <p className="text-xs font-medium text-red-700" role="alert">
              {errorMsg}
            </p>
          )}

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={scanning}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#163E2E] px-5 py-3 text-sm font-semibold text-[#F8F6EF] hover:bg-[#1F4D3A] disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-[#F4D58D]" aria-hidden="true" />
              <span>{scanning ? 'Scanning Email With AI...' : 'Scan Email for Scams & Phishing'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSenderName('');
                setSenderEmail('');
                setReplyTo('');
                setSubject('');
                setBody('');
                setRawEml('');
                setAttachmentNames([]);
                setErrorMsg(null);
              }}
              className="rounded-xl border border-[#163E2E]/20 px-4 py-3 text-xs font-semibold text-[#163E2E] hover:bg-[#EDF3EB]/60 transition-colors cursor-pointer"
            >
              Clear
            </button>
          </div>
        </form>

        {/* Right: Security Verdict Report */}
        <div className="lg:col-span-6 space-y-4">
          {selectedReport ? (
            <div className="rounded-2xl bg-white border border-[#163E2E]/10 p-6 shadow-sm space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-bold ${verdictBadge(
                      selectedReport.verdict,
                    )}`}
                  >
                    {selectedReport.verdict === 'High-Risk Scam' ? (
                      <AlertOctagon className="w-4 h-4" aria-hidden="true" />
                    ) : selectedReport.verdict === 'Suspicious' ? (
                      <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>{selectedReport.verdict}</span>
                  </span>
                  <h3 className="font-display text-lg font-bold text-[#163E2E] mt-2">
                    {selectedReport.subject}
                  </h3>
                  <p className="text-xs text-[#27332C]/70 mt-0.5">
                    From: {selectedReport.senderName} ({selectedReport.senderEmail}) · Category:{' '}
                    <strong>{selectedReport.category}</strong>
                  </p>
                </div>

                <div className="text-right">
                  <div className="text-[11px] font-semibold uppercase text-[#27332C]/60">
                    Threat Score
                  </div>
                  <div className="font-mono text-2xl font-bold text-[#163E2E]">
                    {selectedReport.riskScore}/100
                  </div>
                </div>
              </div>

              {/* Risk Meter */}
              <div className="h-2.5 w-full rounded-full bg-gray-100 overflow-hidden">
                <div
                  className={`h-full transition-all ${
                    selectedReport.riskScore >= 55
                      ? 'bg-red-600'
                      : selectedReport.riskScore >= 25
                        ? 'bg-amber-500'
                        : 'bg-emerald-600'
                  }`}
                  style={{ width: `${Math.max(4, selectedReport.riskScore)}%` }}
                />
              </div>

              <div className="rounded-xl bg-[#FAF9F4] border border-[#163E2E]/10 p-4 text-sm text-[#27332C]">
                {selectedReport.summary}
              </div>

              {selectedReport.redFlags.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-red-800 mb-2">
                    Detected Red Flags ({selectedReport.redFlags.length})
                  </h4>
                  <div className="space-y-2">
                    {selectedReport.redFlags.map((flag, idx) => (
                      <div
                        key={idx}
                        className="rounded-xl border border-red-200 bg-red-50/70 p-3 text-xs"
                      >
                        <div className="flex items-center gap-1.5 font-bold text-red-900">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>{flag.title}</span>
                        </div>
                        <p className="mt-1 text-red-950/80">{flag.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedReport.extractedLinks.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#163E2E]/80 mb-2">
                    Links Inspected ({selectedReport.extractedLinks.length})
                  </h4>
                  <div className="space-y-2">
                    {selectedReport.extractedLinks.map((lnk, idx) => (
                      <div
                        key={idx}
                        className="rounded-lg border border-[#163E2E]/10 bg-[#FAF9F4] p-2.5 text-xs flex items-start justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-mono font-semibold text-[#163E2E] truncate flex items-center gap-1">
                            <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span>{lnk.domain}</span>
                          </div>
                          <p className="text-[#27332C]/75 mt-0.5">{lnk.reason}</p>
                        </div>
                        <span
                          className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                            lnk.risk === 'high'
                              ? 'bg-red-100 text-red-800'
                              : lnk.risk === 'caution'
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {lnk.risk}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl border border-[#163E2E]/10 bg-[#EDF3EB]/50 p-3.5">
                  <h4 className="text-xs font-bold text-[#163E2E] mb-2">Recommended Actions</h4>
                  <ul className="space-y-1.5 text-xs text-[#27332C]/85">
                    {selectedReport.recommendedActions.map((act, idx) => (
                      <li key={idx} className="flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#163E2E] shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{act}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-[#163E2E]/10 bg-[#FAF9F4] p-3.5 space-y-2">
                  <h4 className="text-xs font-bold text-[#163E2E]">Reply Guidance</h4>
                  <p className="text-xs text-[#27332C]/85">{selectedReport.replyGuidance}</p>
                  <div className="pt-2 border-t border-[#163E2E]/10 flex items-center gap-1.5 text-[11px] font-semibold text-[#163E2E]">
                    <PhoneCall className="w-3.5 h-3.5 text-red-700" aria-hidden="true" />
                    <span>Cyber Fraud Helpline: 1930 · cybercrime.gov.in</span>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-white border border-dashed border-[#163E2E]/25 p-10 text-center text-sm text-[#27332C]/70">
              <MailCheck className="w-10 h-10 text-[#163E2E]/40 mx-auto mb-3" aria-hidden="true" />
              <p className="font-semibold text-[#163E2E]">No email scan selected yet</p>
              <p className="mt-1 text-xs">
                Paste any suspicious PM-KISAN, KCC bank, or buyer email on the left (or load a test example) to inspect links, sender mismatch, and phishing tactics.
              </p>
            </div>
          )}

          {/* Scan History */}
          {emailScans.length > 0 && (
            <div className="rounded-2xl bg-white border border-[#163E2E]/10 p-5 shadow-sm">
              <h3 className="font-display text-sm font-bold text-[#163E2E] mb-3">
                Recent Email Scans ({emailScans.length})
              </h3>
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {emailScans.map((item) => (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border p-3 text-xs transition-colors ${
                      selectedReport?.id === item.id
                        ? 'border-[#163E2E] bg-[#EDF3EB]/60'
                        : 'border-[#163E2E]/10 hover:bg-[#FAF9F4]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedReport(item)}
                      className="text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <span className={`rounded px-2 py-0.5 text-[10px] font-bold border ${verdictBadge(item.verdict)}`}>
                          {item.verdict} ({item.riskScore})
                        </span>
                        <span className="font-semibold text-[#163E2E] truncate">{item.subject}</span>
                      </div>
                      <p className="text-[#27332C]/65 truncate mt-0.5">
                        {item.senderEmail} · {new Date(item.createdAt).toLocaleString()}
                      </p>
                    </button>
                    <button
                      type="button"
                      aria-label="Delete scan report"
                      onClick={() => handleDeleteScan(item.id)}
                      className="p-1.5 rounded-lg text-[#27332C]/50 hover:text-red-700 hover:bg-red-50 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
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

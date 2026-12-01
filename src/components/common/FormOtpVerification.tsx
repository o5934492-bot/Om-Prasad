import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, KeyRound, Mail, RefreshCw, ShieldCheck, Smartphone } from 'lucide-react';
import { apiFetch } from '../../utils/apiClient';
import { validateOtpContact, validateSixDigitOtpCode } from '../../utils/agriLogic';
import type { OtpPurpose, OtpSendResponse, OtpVerifyResponse } from '../../types/agri';

interface FormOtpVerificationProps {
  contact: string;
  purpose: OtpPurpose;
  verifiedToken: string | null;
  verifiedForContact?: string | null;
  onVerified: (otpToken: string, verifiedContact: string) => void;
  onReset: () => void;
  label?: string;
  compact?: boolean;
}

export const FormOtpVerification: React.FC<FormOtpVerificationProps> = ({
  contact,
  purpose,
  verifiedToken,
  verifiedForContact,
  onVerified,
  onReset,
  label = 'Contact OTP Verification (Required)',
  compact = false,
}) => {
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [codeInput, setCodeInput] = useState('');
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const prevVerifiedTokenRef = useRef<string | null>(verifiedToken);

  const normalizedContactCheck = validateOtpContact(contact);
  const isVerifiedForCurrent =
    Boolean(verifiedToken) &&
    Boolean(normalizedContactCheck.valid && normalizedContactCheck.normalized) &&
    verifiedForContact === normalizedContactCheck.normalized;

  // Reset verified token whenever the contact field changes away from verified contact
  useEffect(() => {
    if (verifiedToken && verifiedForContact) {
      if (!normalizedContactCheck.valid || normalizedContactCheck.normalized !== verifiedForContact) {
        onReset();
        setOtpSent(false);
        setCodeInput('');
        setPreviewOtp(null);
        setStatusMessage(null);
        setErrorMessage(null);
        setCooldownSeconds(0);
      }
    }
  }, [contact, normalizedContactCheck.valid, normalizedContactCheck.normalized, verifiedToken, verifiedForContact, onReset]);

  // Reset internal OTP fields when parent clears verifiedToken (e.g. after form submission)
  useEffect(() => {
    if (prevVerifiedTokenRef.current && !verifiedToken) {
      setOtpSent(false);
      setCodeInput('');
      setPreviewOtp(null);
      setStatusMessage(null);
      setErrorMessage(null);
      setCooldownSeconds(0);
    }
    prevVerifiedTokenRef.current = verifiedToken;
  }, [verifiedToken]);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const t = window.setInterval(() => {
      setCooldownSeconds((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [cooldownSeconds]);

  const handleSendOtp = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    const check = validateOtpContact(contact);
    if (!check.valid) {
      setErrorMessage(check.reason || 'Please enter a valid email address or mobile number first.');
      return;
    }
    setSending(true);
    try {
      const data = await apiFetch<OtpSendResponse>('/api/otp/send', {
        method: 'POST',
        body: JSON.stringify({ contact: contact.trim(), purpose }),
      });
      setOtpSent(true);
      setCooldownSeconds(30);
      setPreviewOtp(data.previewOtp || null);
      setStatusMessage(data.message);
      setCodeInput('');
    } catch (err: any) {
      setErrorMessage(err?.message || 'Could not send verification OTP.');
    } finally {
      setSending(false);
    }
  };

  const handleVerifyOtp = async () => {
    setErrorMessage(null);
    const codeCheck = validateSixDigitOtpCode(codeInput);
    if (!codeCheck.valid) {
      setErrorMessage(codeCheck.reason || 'Enter the 6-digit OTP.');
      return;
    }
    setVerifying(true);
    try {
      const data = await apiFetch<OtpVerifyResponse>('/api/otp/verify', {
        method: 'POST',
        body: JSON.stringify({
          contact: contact.trim(),
          code: codeCheck.cleaned,
          purpose,
        }),
      });
      onVerified(data.otpToken, data.verifiedContact);
      setPreviewOtp(null);
      setStatusMessage(`OTP verified for ${data.verifiedContact}.`);
    } catch (err: any) {
      setErrorMessage(err?.message || 'OTP verification failed.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div
      className={`rounded-xl border ${
        isVerifiedForCurrent
          ? 'border-[#163E2E]/30 bg-[#EDF3EB]/80'
          : 'border-[#163E2E]/15 bg-[#FAF9F4]'
      } ${compact ? 'p-3' : 'p-4'}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#163E2E]">
          {normalizedContactCheck.channel === 'phone' ? (
            <Smartphone className="w-4 h-4 text-[#6DAB72]" aria-hidden="true" />
          ) : (
            <Mail className="w-4 h-4 text-[#6DAB72]" aria-hidden="true" />
          )}
          <span>{label}</span>
        </div>

        {isVerifiedForCurrent ? (
          <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#163E2E] px-2.5 py-1 text-xs font-semibold text-[#F8F6EF]">
            <CheckCircle2 className="w-3.5 h-3.5 text-[#86EFAC]" aria-hidden="true" />
            <span>OTP Verified</span>
          </span>
        ) : (
          <button
            type="button"
            disabled={sending || cooldownSeconds > 0}
            onClick={handleSendOtp}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#163E2E] px-3 py-1.5 text-xs font-semibold text-[#F8F6EF] hover:bg-[#1F4D3A] disabled:opacity-50 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${sending ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>
              {sending
                ? 'Sending...'
                : cooldownSeconds > 0
                  ? `Resend (${cooldownSeconds}s)`
                  : otpSent
                    ? 'Resend OTP'
                    : 'Send 6-Digit OTP'}
            </span>
          </button>
        )}
      </div>

      {!isVerifiedForCurrent && otpSent && (
        <div className="mt-3 space-y-2.5">
          {previewOtp && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <span>
                In-App Preview OTP (SMTP/SMS gateway not active on server):{' '}
                <strong className="font-mono text-sm tracking-widest">{previewOtp}</strong>
              </span>
              <button
                type="button"
                onClick={() => setCodeInput(previewOtp)}
                className="rounded border border-amber-400 bg-white px-2 py-0.5 text-[11px] font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer"
              >
                Auto-fill Code
              </button>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <KeyRound className="w-4 h-4 text-[#163E2E]/50 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value.replace(/[^\d]/g, '').slice(0, 6))}
                placeholder="Enter 6-digit OTP"
                aria-label="Enter 6-digit verification OTP"
                className="w-full rounded-lg border border-[#163E2E]/20 bg-white pl-9 pr-3 py-2 text-sm font-mono tracking-widest focus:border-[#163E2E] focus:outline-none"
              />
            </div>
            <button
              type="button"
              disabled={verifying || codeInput.length !== 6}
              onClick={handleVerifyOtp}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#6DAB72] px-4 py-2 text-xs font-bold text-[#0C241C] hover:bg-[#5B9A60] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>{verifying ? 'Verifying...' : 'Verify OTP'}</span>
            </button>
          </div>
        </div>
      )}

      {statusMessage && (
        <p className={`mt-2 text-xs ${isVerifiedForCurrent ? 'font-semibold text-[#163E2E]' : 'text-[#27332C]/75'}`}>
          {statusMessage}
        </p>
      )}
      {errorMessage && (
        <p className="mt-2 text-xs font-medium text-red-700" role="alert">
          {errorMessage}
        </p>
      )}
    </div>
  );
};

import React, { useState } from 'react';
import {
  X,
  KeyRound,
  Sprout,
  ShoppingBag,
  Camera,
  ShieldCheck,
  Lock,
  Globe,
} from 'lucide-react';
import { signInWithPopup, type User as FirebaseUser } from 'firebase/auth';
import type { FarmerProfile, FarmingMethod, LandUnit, Language } from '../../types/agri';
import { INDIAN_LOCATIONS } from '../../data/agriReferenceData';
import { apiFetch, setAuthToken } from '../../utils/apiClient';
import {
  checkImageFilenameNotStock,
  validateAuthenticIdentity,
  validateAuthenticName,
  validateUploadedFarmerPhotoDataUrl,
} from '../../utils/agriLogic';
import { auth, appleProvider, googleProvider, syncUserToFirestore } from '../../lib/firebase';
import { compressImageFile } from '../../utils/imageCompress';
import { LanguageOptGroups } from '../common/LanguageOptGroups';
import { FormOtpVerification } from '../common/FormOtpVerification';

interface AuthOnboardingModalProps {
  initialMode: 'login' | 'register' | 'onboarding';
  existingUser?: FarmerProfile | null;
  initialLanguage?: Language;
  onChangeLanguage?: (lang: Language) => void;
  onClose: () => void;
  onSuccess: (user: FarmerProfile) => void;
}

export const AuthOnboardingModal: React.FC<AuthOnboardingModalProps> = ({
  initialMode,
  existingUser,
  initialLanguage,
  onChangeLanguage,
  onClose,
  onSuccess,
}) => {
  const [mode, setMode] = useState<'social' | 'onboarding'>(
    initialMode === 'onboarding' ? 'onboarding' : 'social',
  );
  const [preAuthLanguage, setPreAuthLanguage] = useState<Language | ''>(
    existingUser?.preferredLanguage || '',
  );
  const [accountRole, setAccountRole] = useState<'farmer' | 'customer'>(
    existingUser?.role === 'customer' ? 'customer' : 'farmer',
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const [photoFileName, setPhotoFileName] = useState<string | undefined>(undefined);
  const [photoVerifyState, setPhotoVerifyState] = useState<{
    status: 'idle' | 'verifying' | 'verified' | 'rejected';
    msg?: string;
  }>(() => ({
    status: existingUser?.farmerPhotoVerified ? 'verified' : 'idle',
    msg: existingUser?.farmerPhotoVerifyNote,
  }));

  const [profileForm, setProfileForm] = useState({
    name: existingUser?.name || '',
    phone: existingUser?.phone || '',
    photoUrl: existingUser?.photoUrl || '',
    state: existingUser?.state || 'Haryana',
    district: existingUser?.district || 'Karnal',
    village: existingUser?.village || '',
    preferredLanguage: (existingUser?.preferredLanguage || initialLanguage || 'en') as Language,
    landArea: existingUser?.landArea ?? 2.5,
    landUnit: (existingUser?.landUnit || 'acre') as LandUnit,
    soilType: existingUser?.soilType || 'Loamy',
    irrigationAvailable: existingUser?.irrigationAvailable ?? true,
    waterSource: existingUser?.waterSource || 'Tube Well',
    mainCropsText: existingUser?.mainCrops?.join(', ') || 'Wheat, Mustard',
    experienceYears: existingUser?.experienceYears || 5,
    farmingMethod: (existingUser?.farmingMethod || 'mixed') as FarmingMethod,
  });

  const [authedUser, setAuthedUser] = useState<FarmerProfile | null>(existingUser || null);
  const [otpToken, setOtpToken] = useState<string | null>(null);
  const [otpVerifiedFor, setOtpVerifiedFor] = useState<string | null>(null);

  const completeFirebaseExchange = async (
    fbUser: FirebaseUser,
    roleChoice: 'farmer' | 'customer',
    chosenLanguage: Language,
    nameOverride?: string,
  ) => {
    const idToken = await fbUser.getIdToken(true);
    const res = await apiFetch<{ token: string; user: FarmerProfile }>('/api/auth/firebase', {
      method: 'POST',
      body: JSON.stringify({
        idToken,
        role: roleChoice,
        preferredLanguage: chosenLanguage,
        nameOverride: nameOverride || fbUser.displayName || undefined,
      }),
    });
    setAuthToken(res.token);
    try {
      await syncUserToFirestore(res.user);
    } catch {
      // Firestore sync is non-blocking; server session remains authoritative
    }

    if (!res.user.onboardingCompleted) {
      setAuthedUser(res.user);
      setProfileForm((p) => ({
        ...p,
        name: res.user.name,
        phone: res.user.phone || '',
        photoUrl: res.user.photoUrl || '',
        preferredLanguage: chosenLanguage || res.user.preferredLanguage,
      }));
      setPhotoVerifyState({
        status: res.user.farmerPhotoVerified ? 'verified' : 'idle',
        msg: res.user.farmerPhotoVerifyNote,
      });
      setMode('onboarding');
    } else {
      onSuccess(res.user);
    }
  };

  const handleSocialLogin = async (providerType: 'google' | 'apple') => {
    setError(null);
    setInfo(null);
    if (!preAuthLanguage) {
      setError('Mandatory step: Please choose your preferred Indian or Worldwide language before continuing with Google or Apple.');
      return;
    }
    setLoading(true);
    try {
      const provider = providerType === 'google' ? googleProvider : appleProvider;
      const credential = await signInWithPopup(auth, provider);
      const fbUser = credential.user;
      const displayName = fbUser.displayName || fbUser.email?.split('@')[0] || '';
      const email = fbUser.email || '';

      const idCheck = validateAuthenticIdentity(displayName, email);
      if (!idCheck.valid) {
        setError(
          idCheck.reason ||
            'Your account display name or email failed authenticity verification. Random names and fake emails are not permitted.',
        );
        return;
      }

      // Note: Farmers upload or capture a real camera/device photo during onboarding;
      // external Google/Apple profile URLs are never accepted as seller identity photos.
      await completeFirebaseExchange(fbUser, accountRole, preAuthLanguage, displayName);
    } catch (err: any) {
      const code = String(err?.code || '');
      if (code === 'auth/popup-closed-by-user') {
        setError('Sign-in window was closed before finishing authentication.');
      } else if (code === 'auth/operation-not-allowed') {
        setError(
          providerType === 'apple'
            ? 'Apple Sign-In provider is not yet enabled in Firebase Console. Please enable Apple Sign-In in Firebase Authentication or continue with Google.'
            : 'Google Sign-In is not currently enabled in Firebase Console. Please enable Google Sign-In in Firebase Authentication.',
        );
      } else if (code === 'auth/unauthorized-domain') {
        setError(
          `This domain (${typeof window !== 'undefined' ? window.location.hostname : ''}) must be listed under Firebase Console → Authentication → Settings → Authorized domains.`,
        );
      } else {
        setError(
          err?.message ||
            `Unable to authenticate with ${providerType === 'google' ? 'Google' : 'Apple'}.`,
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    const nameCheck = checkImageFilenameNotStock(file.name);
    if (!nameCheck.valid) {
      setPhotoVerifyState({ status: 'rejected', msg: nameCheck.reason });
      setError(nameCheck.reason || 'Stock or Google image filenames are not allowed.');
      return;
    }
    setPhotoVerifyState({ status: 'verifying', msg: 'Verifying photo authenticity with AI...' });
    try {
      const compressed = await compressImageFile(file, 320, 0.82);
      const formatCheck = validateUploadedFarmerPhotoDataUrl(compressed.base64, {
        required: true,
        fileName: file.name,
      });
      if (!formatCheck.valid) {
        setPhotoVerifyState({ status: 'rejected', msg: formatCheck.reason });
        setError(formatCheck.reason || 'Invalid farmer photograph.');
        return;
      }

      const verifyRes = await apiFetch<{
        approved: boolean;
        reason: string;
        verificationSource: string;
      }>('/api/ai/verify-farmer-photo', {
        method: 'POST',
        body: JSON.stringify({
          photoBase64: compressed.base64,
          fileName: file.name,
        }),
      });

      if (!verifyRes.approved) {
        setPhotoVerifyState({ status: 'rejected', msg: verifyRes.reason });
        setError(verifyRes.reason);
        setProfileForm((p) => ({ ...p, photoUrl: '' }));
        return;
      }

      setPhotoFileName(file.name);
      setPhotoVerifyState({ status: 'verified', msg: verifyRes.reason });
      setProfileForm((p) => ({ ...p, photoUrl: compressed.base64 }));
    } catch (err: any) {
      setPhotoVerifyState({ status: 'rejected', msg: err?.message || 'Photo verification failed.' });
      setError(err.message || 'Could not verify profile photograph.');
    }
  };

  const handleSaveOnboarding = async (skipOptional: boolean) => {
    setError(null);
    const nameCheck = validateAuthenticName(profileForm.name || authedUser?.name || '');
    if (!nameCheck.valid) {
      setError(nameCheck.reason || 'Please enter your genuine full name.');
      return;
    }

    const isCustomer = (authedUser?.role || accountRole) === 'customer';
    if (!isCustomer) {
      const photoCheck = validateUploadedFarmerPhotoDataUrl(profileForm.photoUrl, {
        required: true,
        fileName: photoFileName,
      });
      if (!photoCheck.valid) {
        setError(
          photoCheck.reason ||
            'A verified personal farmer photo upload is compulsory (Google or website images are not allowed).',
        );
        return;
      }
      if (photoVerifyState.status === 'verifying') {
        setError('Please wait while KISAN SETU verifies your uploaded farmer photo.');
        return;
      }
      if (photoVerifyState.status === 'rejected') {
        setError(photoVerifyState.msg || 'Uploaded farmer photo failed AI authenticity check.');
        return;
      }
    }

    if (!profileForm.preferredLanguage) {
      setError('Preferred language is mandatory. Please select your language.');
      return;
    }

    const onboardingOtpContact = profileForm.phone.trim() || authedUser?.email || '';
    if (!otpToken) {
      setError('Please complete the 6-digit OTP verification for your contact phone or email below before completing registration.');
      return;
    }

    setLoading(true);
    try {
      const payload = skipOptional
        ? {
            onboardingCompleted: true,
            name: profileForm.name.trim(),
            preferredLanguage: profileForm.preferredLanguage,
            photoUrl: profileForm.photoUrl || undefined,
            photoFileName,
            phone: profileForm.phone.trim() || undefined,
            otpToken,
            otpContact: onboardingOtpContact,
          }
        : {
            ...profileForm,
            name: profileForm.name.trim(),
            photoFileName,
            landArea: isCustomer ? 0 : profileForm.landArea,
            mainCrops: isCustomer
              ? []
              : profileForm.mainCropsText
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean),
            onboardingCompleted: true,
            otpToken,
            otpContact: onboardingOtpContact,
          };
      const res = await apiFetch<{ user: FarmerProfile }>('/api/profile', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      try {
        await syncUserToFirestore(res.user);
      } catch {
        // non-blocking
      }
      onSuccess(res.user);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const stateOptions = Array.from(new Set(INDIAN_LOCATIONS.map((l) => l.state)));
  const districtOptions = INDIAN_LOCATIONS.filter((l) => l.state === profileForm.state);
  const isCustomerOnboarding = (authedUser?.role || accountRole) === 'customer';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="KISAN SETU Account & Onboarding"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4 overflow-y-auto"
    >
      <div className="relative w-full max-w-lg rounded-2xl border border-[#133427]/15 bg-[#FAF9F4] p-6 sm:p-7 shadow-2xl my-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close authentication modal"
          className="absolute top-4 right-4 rounded-lg p-1.5 text-[#1E2822]/70 hover:bg-[#DCE8D5]/60 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {mode !== 'onboarding' ? (
          <>
            <div className="flex items-center gap-2.5 text-[#133427]">
              <Sprout className="w-6 h-6 text-[#3E8E63] shrink-0" />
              <div>
                <h2 className="font-display text-xl font-bold">
                  {initialMode === 'register'
                    ? 'Register with KISAN SETU'
                    : 'Sign In to KISAN SETU'}
                </h2>
                <p className="text-[11px] font-medium text-[#9E7827]">
                  Apne Khet Se Bhavishya Tak, AI ka Saath!
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-[#C89F47]/40 bg-[#0C241C] px-4 py-3 text-xs text-[#FAF9F4] flex items-start gap-2.5">
              <Lock className="w-4 h-4 text-[#E5C77B] shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-[#E5C77B]">
                  Compulsory Verified Google or Apple Account
                </p>
                <p className="mt-0.5 text-[11px] text-[#FAF9F4]/80 leading-relaxed">
                  To stop scammers and fake profiles, demo accounts, random names, and disposable emails are strictly disabled. Authenticate with your real Google or Apple identity.
                </p>
              </div>
            </div>

            {/* Mandatory Step 1: Preferred Language Selector (All Indian & Worldwide Languages) */}
            <div className="mt-4">
              <label
                htmlFor="auth-mandatory-language"
                className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#8B674A] mb-1.5"
              >
                <Globe className="w-3.5 h-3.5 text-[#133427]" />
                <span>Step 1 · Select Your Language (Mandatory *)</span>
              </label>
              <select
                id="auth-mandatory-language"
                required
                value={preAuthLanguage}
                onChange={(e) => {
                  const chosen = e.target.value as Language | '';
                  setPreAuthLanguage(chosen);
                  setError(null);
                  if (chosen) {
                    setProfileForm((p) => ({ ...p, preferredLanguage: chosen }));
                    onChangeLanguage?.(chosen);
                  }
                }}
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm font-semibold text-[#133427] bg-white focus:outline-none focus:ring-2 focus:ring-[#3E8E63] ${
                  !preAuthLanguage ? 'border-[#C9784A]' : 'border-[#133427]/25'
                }`}
              >
                <option value="">— Choose your Indian or Worldwide language * —</option>
                <LanguageOptGroups />
              </select>
            </div>

            {/* Step 2: Account Role Selector: Farmer vs Customer */}
            <div className="mt-4">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#8B674A] mb-2">
                Step 2 · Select Account Type
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setAccountRole('farmer')}
                  className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                    accountRole === 'farmer'
                      ? 'border-[#133427] bg-[#133427] text-white'
                      : 'border-[#133427]/20 bg-white text-[#133427] hover:bg-[#DCE8D5]/40'
                  }`}
                >
                  <Sprout className="w-4 h-4 shrink-0" />
                  <div>
                    <p className="font-bold leading-tight">Farmer</p>
                    <p className="text-[10px] opacity-80">Map land, grow & sell crops</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setAccountRole('customer')}
                  className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-xs transition-colors cursor-pointer ${
                    accountRole === 'customer'
                      ? 'border-[#133427] bg-[#133427] text-white'
                      : 'border-[#133427]/20 bg-white text-[#133427] hover:bg-[#DCE8D5]/40'
                  }`}
                >
                  <ShoppingBag className="w-4 h-4 shrink-0" />
                  <div>
                    <p className="font-bold leading-tight">Customer / Buyer</p>
                    <p className="text-[10px] opacity-80">Buy verified crops directly</p>
                  </div>
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-3.5 rounded-lg bg-[#C9784A]/15 border border-[#C9784A]/40 px-3.5 py-2.5 text-xs font-medium text-[#8B4722]"
              >
                {error}
              </div>
            )}
            {info && (
              <div className="mt-3.5 rounded-lg bg-[#DCE8D5] border border-[#3E8E63] px-3.5 py-2.5 text-xs font-medium text-[#133427]">
                {info}
              </div>
            )}

            {/* Compulsory Google & Apple Sign-In / Registration Buttons */}
            <div className="mt-4 space-y-2.5">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#8B674A]">
                Step 3 · Continue with Verified Identity
              </span>
              <button
                type="button"
                disabled={loading}
                onClick={() => handleSocialLogin('google')}
                className="w-full inline-flex items-center justify-center gap-2.5 rounded-xl border border-[#133427]/25 bg-white px-4 py-3 text-sm font-semibold text-[#133427] hover:bg-[#DCE8D5]/45 disabled:opacity-60 transition-colors cursor-pointer shadow-xs"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                <span>
                  {loading ? 'Connecting...' : 'Continue with Google'}
                </span>
              </button>

              <button
                type="button"
                disabled={loading}
                onClick={() => handleSocialLogin('apple')}
                className="w-full inline-flex items-center justify-center gap-2.5 rounded-xl border border-[#133427]/25 bg-[#1B1F1D] px-4 py-3 text-sm font-semibold text-white hover:bg-black disabled:opacity-60 transition-colors cursor-pointer shadow-xs"
              >
                <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43Zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45Z" />
                </svg>
                <span>
                  {loading ? 'Connecting...' : 'Continue with Apple'}
                </span>
              </button>
            </div>

            <div className="mt-4 flex items-center gap-2 text-[11px] text-[#1E2822]/75">
              <ShieldCheck className="w-4 h-4 text-[#3E8E63] shrink-0" />
              <span>
                Farmers will also verify a live camera/device photo before selling on KISAN SETU Market.
              </span>
            </div>
          </>
        ) : (
          /* Onboarding Step */
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-[#133427]">
              <KeyRound className="w-5 h-5 text-[#3E8E63]" />
              <h2 className="font-display text-xl font-bold">
                {isCustomerOnboarding ? 'Personalize Buyer Profile' : 'Personalize Your Farm Profile'}
              </h2>
            </div>
            <p className="text-xs text-[#1E2822]/75">
              {isCustomerOnboarding
                ? 'Set your location and contact details so verified farmers can coordinate direct crop delivery.'
                : 'Help KISAN SETU tailor weather, land evidence mapping, and marketplace seller identity.'}
            </p>

            {error && (
              <div className="rounded-lg bg-[#C9784A]/15 px-3 py-2 text-xs text-[#8B4722]">{error}</div>
            )}

            <div className="rounded-xl border border-[#133427]/20 bg-white p-3 space-y-2">
              <div className="flex items-center gap-3">
                <div className="h-14 w-14 rounded-full overflow-hidden bg-[#DCE8D5] flex items-center justify-center shrink-0">
                  {profileForm.photoUrl ? (
                    <img src={profileForm.photoUrl} alt="Identity portrait" className="h-full w-full object-cover" />
                  ) : (
                    <Camera className="w-5 h-5 text-[#133427]" />
                  )}
                </div>
                <div className="flex-1 text-xs">
                  <p className="font-semibold text-[#133427]">
                    {isCustomerOnboarding
                      ? 'Buyer Profile Photo (Optional)'
                      : 'Farmer Identity Portrait (Compulsory *)'}
                  </p>
                  <p className="text-[#1E2822]/70">
                    {isCustomerOnboarding
                      ? 'Optional photo for farmer pickup verification.'
                      : 'Upload or capture your own photo. Google, stock & website images are blocked by AI.'}
                  </p>
                </div>
                <div className="flex gap-1.5 shrink-0">
                  <label className="rounded-lg border border-[#133427]/25 bg-[#FAF9F4] px-2.5 py-1.5 text-xs font-semibold text-[#133427] hover:bg-[#DCE8D5]/50 cursor-pointer">
                    Camera
                    <input
                      type="file"
                      accept="image/*"
                      capture="user"
                      onChange={(e) => void handlePhotoSelect(e)}
                      className="hidden"
                    />
                  </label>
                  <label className="rounded-lg border border-[#133427]/25 bg-[#FAF9F4] px-2.5 py-1.5 text-xs font-semibold text-[#133427] hover:bg-[#DCE8D5]/50 cursor-pointer">
                    Upload
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handlePhotoSelect(e)}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
              {photoVerifyState.status !== 'idle' && (
                <p
                  className={`text-[11px] font-medium ${
                    photoVerifyState.status === 'verified'
                      ? 'text-[#133427]'
                      : photoVerifyState.status === 'rejected'
                        ? 'text-[#C9784A]'
                        : 'text-[#8B674A]'
                  }`}
                >
                  {photoVerifyState.status === 'verified' && '✓ AI Verified: '}
                  {photoVerifyState.msg}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-[#133427] mb-1">Full Name</label>
                <input
                  type="text"
                  value={profileForm.name}
                  onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))}
                  className="w-full rounded-lg border border-[#133427]/20 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#133427] mb-1">Contact Phone</label>
                <input
                  type="tel"
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm((p) => ({ ...p, phone: e.target.value }))}
                  placeholder="+91-98..."
                  className="w-full rounded-lg border border-[#133427]/20 bg-white px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#133427] mb-1">
                  Preferred Language (Mandatory *)
                </label>
                <select
                  required
                  value={profileForm.preferredLanguage}
                  onChange={(e) => {
                    const nextLang = e.target.value as Language;
                    setProfileForm((p) => ({ ...p, preferredLanguage: nextLang }));
                    onChangeLanguage?.(nextLang);
                  }}
                  className="w-full rounded-lg border border-[#133427]/20 bg-white px-3 py-2 text-sm"
                >
                  <LanguageOptGroups />
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#133427] mb-1">State</label>
                <select
                  value={profileForm.state}
                  onChange={(e) => {
                    const nextState = e.target.value;
                    const firstDist = INDIAN_LOCATIONS.find((l) => l.state === nextState)?.district || '';
                    setProfileForm((p) => ({ ...p, state: nextState, district: firstDist }));
                  }}
                  className="w-full rounded-lg border border-[#133427]/20 bg-white px-3 py-2 text-sm"
                >
                  {stateOptions.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#133427] mb-1">District</label>
                <select
                  value={profileForm.district}
                  onChange={(e) => setProfileForm((p) => ({ ...p, district: e.target.value }))}
                  className="w-full rounded-lg border border-[#133427]/20 bg-white px-3 py-2 text-sm"
                >
                  {districtOptions.map((d) => (
                    <option key={d.district} value={d.district}>{d.district}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#133427] mb-1">Village / Locality</label>
                <input
                  type="text"
                  value={profileForm.village}
                  onChange={(e) => setProfileForm((p) => ({ ...p, village: e.target.value }))}
                  placeholder="e.g. Nilokheri"
                  className="w-full rounded-lg border border-[#133427]/20 bg-white px-3 py-2 text-sm"
                />
              </div>

              {!isCustomerOnboarding && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block font-semibold text-[#133427] mb-1">Land Area</label>
                      <input
                        type="number"
                        step="0.5"
                        min="0.1"
                        value={profileForm.landArea}
                        onChange={(e) => setProfileForm((p) => ({ ...p, landArea: Number(e.target.value) }))}
                        className="w-full rounded-lg border border-[#133427]/20 bg-white px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-[#133427] mb-1">Unit</label>
                      <select
                        value={profileForm.landUnit}
                        onChange={(e) => setProfileForm((p) => ({ ...p, landUnit: e.target.value as LandUnit }))}
                        className="w-full rounded-lg border border-[#133427]/20 bg-white px-3 py-2 text-sm"
                      >
                        <option value="acre">Acre</option>
                        <option value="hectare">Hectare</option>
                        <option value="bigha">Bigha</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block font-semibold text-[#133427] mb-1">Soil Type</label>
                    <select
                      value={profileForm.soilType}
                      onChange={(e) => setProfileForm((p) => ({ ...p, soilType: e.target.value }))}
                      className="w-full rounded-lg border border-[#133427]/20 bg-white px-3 py-2 text-sm"
                    >
                      <option value="Loamy">Loamy</option>
                      <option value="Clay Loam">Clay Loam</option>
                      <option value="Sandy Loam">Sandy Loam</option>
                      <option value="Black Cotton">Black Cotton</option>
                      <option value="Alluvial">Alluvial</option>
                      <option value="Red Soil">Red Soil</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-[#133427] mb-1">Water Source</label>
                    <input
                      type="text"
                      value={profileForm.waterSource}
                      onChange={(e) => setProfileForm((p) => ({ ...p, waterSource: e.target.value }))}
                      className="w-full rounded-lg border border-[#133427]/20 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#133427] mb-1">Main Crops (comma separated)</label>
                    <input
                      type="text"
                      value={profileForm.mainCropsText}
                      onChange={(e) => setProfileForm((p) => ({ ...p, mainCropsText: e.target.value }))}
                      className="w-full rounded-lg border border-[#133427]/20 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </>
              )}
            </div>

            <FormOtpVerification
              contact={profileForm.phone.trim() || authedUser?.email || ''}
              purpose="onboarding"
              verifiedToken={otpToken}
              verifiedForContact={otpVerifiedFor}
              onVerified={(tok, vc) => {
                setOtpToken(tok);
                setOtpVerifiedFor(vc);
                setError(null);
              }}
              onReset={() => {
                setOtpToken(null);
                setOtpVerifiedFor(null);
              }}
              label={`Form Contact OTP Verification (${profileForm.phone.trim() ? 'Phone' : 'Email'} *)`}
              compact
            />

            <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                disabled={loading || !otpToken}
                onClick={() => handleSaveOnboarding(true)}
                className="text-xs font-semibold text-[#8B674A] hover:underline disabled:opacity-45 cursor-pointer"
              >
                Skip Optional Fields
              </button>
              <button
                type="button"
                disabled={loading || !otpToken}
                onClick={() => handleSaveOnboarding(false)}
                className="rounded-lg bg-[#133427] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0C241C] disabled:opacity-55 cursor-pointer"
              >
                {loading ? 'Saving...' : isCustomerOnboarding ? 'Save & Open Direct Market' : 'Save & Open Dashboard'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

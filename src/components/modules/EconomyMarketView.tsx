import React, { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Search,
  Plus,
  Flag,
  MessageSquare,
  Tractor,
  Trash2,
  Info,
  ShieldCheck,
  ShoppingBag,
  Phone,
  Mail,
  AlertTriangle,
  Camera,
  TrendingUp,
  CheckCircle2,
} from 'lucide-react';
import type {
  AiSurveyResult,
  CropOrderRecord,
  CropSurveyAnswers,
  EquipmentBooking,
  EquipmentListing,
  FarmerProfile,
  FarmingMethod,
  MarketplaceListing,
} from '../../types/agri';
import { REFERENCE_MANDI_PRICES } from '../../data/agriReferenceData';
import {
  analyzeMarketPricePosition,
  checkImageFilenameNotStock,
  validateListingInput,
  validateUploadedFarmerPhotoDataUrl,
} from '../../utils/agriLogic';
import { apiFetch } from '../../utils/apiClient';
import { compressImageFile } from '../../utils/imageCompress';
import { createOrderInFirestore, publishVerifiedListingToFirestore } from '../../lib/firebase';
import { FormOtpVerification } from '../common/FormOtpVerification';

interface EconomyMarketViewProps {
  mode: 'mandi' | 'marketplace' | 'machinery';
  user: FarmerProfile;
  listings: MarketplaceListing[];
  equipment: EquipmentListing[];
  bookings: EquipmentBooking[];
  onAddListing: (item: MarketplaceListing) => void;
  onUpdateListing: (item: MarketplaceListing) => void;
  onDeleteListing: (id: string) => void;
  onAddBooking: (b: EquipmentBooking) => void;
  onCancelBooking: (id: string) => void;
  onUpdateUser?: (u: FarmerProfile) => void;
}

export const EconomyMarketView: React.FC<EconomyMarketViewProps> = ({
  mode,
  user,
  listings,
  equipment,
  bookings,
  onAddListing,
  onUpdateListing,
  onDeleteListing,
  onAddBooking,
  onCancelBooking,
  onUpdateUser,
}) => {
  const prefersReduced = useReducedMotion();
  const [mandiQuery, setMandiQuery] = useState('');
  const [selectedMandiId, setSelectedMandiId] = useState(REFERENCE_MANDI_PRICES[0].id);

  // Marketplace state
  const [mktSearch, setMktSearch] = useState('');
  const [gradeFilter, setGradeFilter] = useState('All');
  const [showAddForm, setShowAddForm] = useState(false);
  const [listingForm, setListingForm] = useState({
    crop: '',
    quantityQuintals: '',
    pricePerQuintal: '',
    qualityGrade: 'Grade A' as MarketplaceListing['qualityGrade'],
    location: `${user.district}, ${user.state}`,
    availableFrom: new Date().toISOString().slice(0, 10),
    description: '',
    imageUrl: '',
  });
  const [surveyAnswers, setSurveyAnswers] = useState<CropSurveyAnswers>({
    harvestStatus: 'Ready at Farm / Warehouse',
    moisturePercent: 12,
    cultivationMethod: (user.farmingMethod || 'mixed') as FarmingMethod,
    inspectionAllowed: true,
    originDistrict: `${user.district}, ${user.state}`,
    directDispatchDays: 2,
  });
  const [verifyingListing, setVerifyingListing] = useState(false);
  const [sellerPhotoVerifying, setSellerPhotoVerifying] = useState(false);
  const [sellerPhotoStatus, setSellerPhotoStatus] = useState<{ type: 'idle' | 'ok' | 'err'; msg?: string }>({
    type: 'idle',
  });
  const [surveyBlockedFlags, setSurveyBlockedFlags] = useState<string[] | null>(null);
  const [listingError, setListingError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [sellerOtpContact, setSellerOtpContact] = useState(user.phone || user.email || '');
  const [sellerOtpToken, setSellerOtpToken] = useState<string | null>(null);
  const [sellerOtpFor, setSellerOtpFor] = useState<string | null>(null);

  // Buy Direct & Contact Farmer Modals
  const [buyModalListing, setBuyModalListing] = useState<MarketplaceListing | null>(null);
  const [buyForm, setBuyForm] = useState({
    quantityQuintals: '1',
    deliveryMode: 'Farm Gate Pickup' as 'Farm Gate Pickup' | 'Local Mandi Delivery',
    buyerContact: user.phone || user.email || '',
    note: '',
  });
  const [buyError, setBuyError] = useState<string | null>(null);
  const [buySubmitting, setBuySubmitting] = useState(false);

  const [contactModalListing, setContactModalListing] = useState<MarketplaceListing | null>(null);
  const [offerForm, setOfferForm] = useState({
    price: '',
    buyerContact: user.phone || user.email || '',
    message: '',
  });
  const [offerError, setOfferError] = useState<string | null>(null);
  const [marketBanner, setMarketBanner] = useState<string | null>(null);

  // Equipment booking state
  const [bookingHours, setBookingHours] = useState(3);
  const [bookingDate, setBookingDate] = useState(new Date().toISOString().slice(0, 10));
  const [machineryError, setMachineryError] = useState<string | null>(null);

  const priceAnalysis = useMemo(
    () =>
      analyzeMarketPricePosition(
        listingForm.crop,
        Number(listingForm.pricePerQuintal),
        REFERENCE_MANDI_PRICES,
      ),
    [listingForm.crop, listingForm.pricePerQuintal],
  );

  const handleCropPhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setListingError(null);
    try {
      const compressed = await compressImageFile(file, 960, 0.8);
      setListingForm((p) => ({ ...p, imageUrl: compressed.base64 }));
    } catch (err: any) {
      setListingError(err?.message || 'Could not process crop photo.');
    }
  };

  const hasVerifiedFarmerPhoto =
    Boolean(user.farmerPhotoVerified) &&
    validateUploadedFarmerPhotoDataUrl(user.photoUrl, { required: true }).valid;

  const handleSellerIdentityPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setListingError(null);
    const nameCheck = checkImageFilenameNotStock(file.name);
    if (!nameCheck.valid) {
      setSellerPhotoStatus({ type: 'err', msg: nameCheck.reason });
      return;
    }
    setSellerPhotoVerifying(true);
    setSellerPhotoStatus({ type: 'idle', msg: 'Verifying your identity photo with AI...' });
    try {
      const compressed = await compressImageFile(file, 320, 0.82);
      const formatCheck = validateUploadedFarmerPhotoDataUrl(compressed.base64, {
        required: true,
        fileName: file.name,
      });
      if (!formatCheck.valid) {
        setSellerPhotoStatus({ type: 'err', msg: formatCheck.reason });
        return;
      }
      const verifyRes = await apiFetch<{ approved: boolean; reason: string }>('/api/ai/verify-farmer-photo', {
        method: 'POST',
        body: JSON.stringify({ photoBase64: compressed.base64, fileName: file.name }),
      });
      if (!verifyRes.approved) {
        setSellerPhotoStatus({ type: 'err', msg: verifyRes.reason });
        return;
      }
      const profileRes = await apiFetch<{ user: FarmerProfile }>('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({ photoUrl: compressed.base64, photoFileName: file.name }),
      });
      onUpdateUser?.(profileRes.user);
      setSellerPhotoStatus({ type: 'ok', msg: `Verified: ${verifyRes.reason}` });
    } catch (err: any) {
      setSellerPhotoStatus({ type: 'err', msg: err?.message || 'Unable to verify farmer photo.' });
    } finally {
      setSellerPhotoVerifying(false);
    }
  };

  const handleVerifyAndPublishListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasVerifiedFarmerPhoto) {
      setListingError(
        'Compulsory Farmer Identity Photo required before selling. Please upload or capture your own photo (Google/website images are blocked).',
      );
      return;
    }
    const qty = Number(listingForm.quantityQuintals);
    const price = Number(listingForm.pricePerQuintal);
    const err = validateListingInput({
      crop: listingForm.crop,
      quantityQuintals: qty,
      pricePerQuintal: price,
      location: listingForm.location,
    });
    if (err) {
      setListingError(err);
      return;
    }
    if (!sellerOtpToken) {
      setListingError('Please verify your seller contact phone or email with a 6-digit OTP before publishing.');
      return;
    }

    setListingError(null);
    setSurveyBlockedFlags(null);
    setVerifyingListing(true);

    try {
      const surveyRes = await apiFetch<{ surveyResult: AiSurveyResult }>('/api/marketplace/verify-survey', {
        method: 'POST',
        body: JSON.stringify({
          crop: listingForm.crop,
          quantityQuintals: qty,
          pricePerQuintal: price,
          qualityGrade: listingForm.qualityGrade,
          location: listingForm.location,
          description: listingForm.description,
          survey: surveyAnswers,
        }),
      });

      if (!surveyRes.surveyResult.passed) {
        setSurveyBlockedFlags(
          surveyRes.surveyResult.flags.length
            ? surveyRes.surveyResult.flags
            : [surveyRes.surveyResult.summary],
        );
        return;
      }

      const publishRes = await apiFetch<{ item: MarketplaceListing }>('/api/marketplace', {
        method: 'POST',
        body: JSON.stringify({
          ...listingForm,
          quantityQuintals: qty,
          pricePerQuintal: price,
          surveyAnswers,
          aiSurvey: surveyRes.surveyResult,
          otpToken: sellerOtpToken,
          sellerOtpContact,
        }),
      });

      try {
        await publishVerifiedListingToFirestore(publishRes.item);
      } catch {
        // non-blocking for local demo sessions
      }

      onAddListing(publishRes.item);
      setMarketBanner(
        `AI Survey Passed (${surveyRes.surveyResult.trustScore}/100 Trust Score) — "${publishRes.item.crop}" is now live on KISAN SETU Market!`,
      );
      setListingForm({
        crop: '',
        quantityQuintals: '',
        pricePerQuintal: '',
        qualityGrade: 'Grade A',
        location: `${user.district}, ${user.state}`,
        availableFrom: new Date().toISOString().slice(0, 10),
        description: '',
        imageUrl: '',
      });
      setSellerOtpToken(null);
      setSellerOtpFor(null);
      setShowAddForm(false);
    } catch (errObj: any) {
      setListingError(errObj.message || 'Unable to verify and publish listing.');
    } finally {
      setVerifyingListing(false);
    }
  };

  const handlePlaceDirectOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!buyModalListing) return;
    setBuyError(null);
    setBuySubmitting(true);

    try {
      const qty = Number(buyForm.quantityQuintals);
      const res = await apiFetch<{ item: MarketplaceListing; order: CropOrderRecord }>(
        `/api/marketplace/${buyModalListing.id}/order`,
        {
          method: 'POST',
          body: JSON.stringify({
            quantityQuintals: qty,
            deliveryMode: buyForm.deliveryMode,
            buyerContact: buyForm.buyerContact,
            note: buyForm.note,
          }),
        },
      );
      try {
        await createOrderInFirestore(res.order, res.item);
      } catch {
        // non-blocking for local demo sessions
      }
      onUpdateListing(res.item);
      const sellerContact =
        [buyModalListing.sellerPhone, buyModalListing.sellerEmail].filter(Boolean).join(' / ') ||
        'in-app notifications';
      setMarketBanner(
        `Direct Order #${res.order.id.slice(-5)} confirmed for ${res.order.quantityQuintals} qtl of ${buyModalListing.crop} (₹${res.order.totalInr.toLocaleString('en-IN')}). Farmer contact: ${sellerContact}`,
      );
      setBuyModalListing(null);
      setBuyForm((p) => ({ ...p, quantityQuintals: '1', note: '' }));
    } catch (errObj: any) {
      setBuyError(errObj.message || 'Unable to place direct purchase order.');
    } finally {
      setBuySubmitting(false);
    }
  };

  const handleSendOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactModalListing) return;
    setOfferError(null);
    try {
      const res = await apiFetch<{ item: MarketplaceListing }>(
        `/api/marketplace/${contactModalListing.id}/enquiry`,
        {
          method: 'POST',
          body: JSON.stringify({
            offerPricePerQuintal: offerForm.price ? Number(offerForm.price) : 0,
            buyerContact: offerForm.buyerContact,
            message: offerForm.message,
          }),
        },
      );
      onUpdateListing(res.item);
      setMarketBanner(
        `Direct message sent to ${contactModalListing.sellerName}. You can also contact them directly at ${contactModalListing.sellerPhone || contactModalListing.sellerEmail || 'their listed profile'}.`,
      );
      setContactModalListing(null);
      setOfferForm({ price: '', buyerContact: user.phone || user.email || '', message: '' });
    } catch (errObj: any) {
      setOfferError(errObj.message || 'Unable to send message to the farmer.');
    }
  };

  if (mode === 'mandi') {
    const filtered = REFERENCE_MANDI_PRICES.filter(
      (r) =>
        r.crop.toLowerCase().includes(mandiQuery.toLowerCase()) ||
        r.mandi.toLowerCase().includes(mandiQuery.toLowerCase()) ||
        r.state.toLowerCase().includes(mandiQuery.toLowerCase()),
    );
    const activeRow = REFERENCE_MANDI_PRICES.find((r) => r.id === selectedMandiId) ?? REFERENCE_MANDI_PRICES[0];
    const maxHistory = Math.max(...activeRow.history.map((h) => h.price));

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-[#1F4D3A]">Mandi Market Intelligence</h1>
            <p className="text-sm text-[#27332C]/75">
              Compare modal prices per quintal across regional markets before setting your Market price.
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#8B674A] absolute left-3 top-3" />
            <input
              type="text"
              value={mandiQuery}
              onChange={(e) => setMandiQuery(e.target.value)}
              placeholder="Search crop, mandi, or state..."
              className="w-full rounded-lg border border-[#1F4D3A]/20 bg-white pl-9 pr-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-[#8B674A]/30 bg-[#F8F6EF] p-4 text-xs text-[#27332C]">
          <Info className="w-4 h-4 text-[#8B674A] shrink-0 mt-0.5" />
          <span>
            Transparency Notice: The figures below are a <strong>Reference MSP & Sample Mandi Benchmark</strong> (never disguised as live daily Agmarknet arrivals).
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[#1F4D3A]/15 text-[#8B674A]">
                  <th className="py-2">Crop</th>
                  <th className="py-2">Mandi</th>
                  <th className="py-2 text-right">Min</th>
                  <th className="py-2 text-right">Max</th>
                  <th className="py-2 text-right">Modal ₹/qtl</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1F4D3A]/10">
                {filtered.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => setSelectedMandiId(row.id)}
                    className={`cursor-pointer transition-colors hover:bg-[#F8F6EF] ${
                      selectedMandiId === row.id ? 'bg-[#DCE8D5]/45' : ''
                    }`}
                  >
                    <td className="py-3 font-semibold text-[#1F4D3A]">{row.crop}</td>
                    <td className="py-3 text-[#27332C]/80">
                      {row.mandi} · {row.state}
                    </td>
                    <td className="py-3 text-right font-mono tabular-nums">₹{row.minPrice}</td>
                    <td className="py-3 text-right font-mono tabular-nums">₹{row.maxPrice}</td>
                    <td className="py-3 text-right font-mono font-bold text-[#1F4D3A] tabular-nums">
                      ₹{row.modalPrice}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="lg:col-span-5 rounded-2xl border border-[#1F4D3A]/15 bg-white p-5">
            <p className="text-xs font-medium text-[#8B674A]">{activeRow.date}</p>
            <h2 className="mt-1 font-display text-lg font-bold text-[#1F4D3A]">
              {activeRow.crop} · {activeRow.mandi}
            </h2>
            <p className="text-xs text-[#27332C]/70">{activeRow.source}</p>

            <div className="mt-6 flex items-end gap-3 h-40 pt-4 border-b border-[#1F4D3A]/15">
              {activeRow.history.map((pt) => {
                const hPct = Math.round((pt.price / maxHistory) * 100);
                return (
                  <div key={pt.label} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                    <span className="font-mono text-[10px] text-[#1F4D3A] tabular-nums">₹{pt.price}</span>
                    <motion.div
                      initial={prefersReduced ? false : { height: 0 }}
                      animate={{ height: `${hPct}%` }}
                      transition={{ duration: 0.45 }}
                      className="w-full max-w-[36px] rounded-t-md bg-[#6DAB72]"
                    />
                    <span className="text-[11px] font-medium text-[#8B674A] py-1">{pt.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'machinery') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1F4D3A]">Machinery & Equipment Rental</h1>
          <p className="text-sm text-[#27332C]/75">
            Discover nearby Custom Hiring Centre equipment, check hourly rates, and manage booking requests.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 rounded-xl border border-[#1F4D3A]/15 bg-white p-4 text-xs">
          <div>
            <label className="block font-semibold text-[#1F4D3A] mb-1">Preferred Date</label>
            <input
              type="date"
              value={bookingDate}
              onChange={(e) => setBookingDate(e.target.value)}
              className="rounded-lg border border-[#1F4D3A]/20 px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#1F4D3A] mb-1">Hours Needed</label>
            <input
              type="number"
              min="1"
              max="24"
              value={bookingHours}
              onChange={(e) => setBookingHours(Number(e.target.value))}
              className="w-24 rounded-lg border border-[#1F4D3A]/20 px-3 py-1.5 text-sm font-mono"
            />
          </div>
        </div>

        {machineryError && (
          <div className="rounded-xl border border-[#C9784A]/40 bg-[#C9784A]/10 px-4 py-3 text-xs font-medium text-[#8B4722]">
            {machineryError}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {equipment.map((eq) => (
            <div key={eq.id} className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Tractor className="w-5 h-5 text-[#1F4D3A]" />
                    <h2 className="font-display text-base font-bold text-[#1F4D3A]">{eq.name}</h2>
                  </div>
                  <span className="font-mono text-sm font-bold text-[#1F4D3A] tabular-nums">
                    ₹{eq.ratePerHourInr}/hr
                  </span>
                </div>
                <p className="mt-2 text-xs text-[#8B674A]">
                  {eq.type} · {eq.providerName} · {eq.location}
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  setMachineryError(null);
                  if (!bookingDate || !Number.isFinite(bookingHours) || bookingHours < 1 || bookingHours > 24) {
                    setMachineryError('Please select a valid date and hours between 1 and 24.');
                    return;
                  }
                  try {
                    const res = await apiFetch<{ item: EquipmentBooking }>('/api/equipment/book', {
                      method: 'POST',
                      body: JSON.stringify({ equipmentId: eq.id, date: bookingDate, hours: bookingHours }),
                    });
                    onAddBooking(res.item);
                  } catch (errObj: any) {
                    setMachineryError(errObj.message || 'Unable to request equipment booking.');
                  }
                }}
                className="mt-4 w-full rounded-lg bg-[#1F4D3A] py-2 text-xs font-semibold text-white hover:bg-[#163829] cursor-pointer"
              >
                Request Booking ({bookingHours} hrs · ₹{(eq.ratePerHourInr * bookingHours).toLocaleString('en-IN')})
              </button>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-5">
          <h2 className="font-display text-lg font-bold text-[#1F4D3A]">My Equipment Bookings</h2>
          {bookings.length === 0 ? (
            <p className="mt-2 text-xs text-[#27332C]/70">No equipment bookings requested yet.</p>
          ) : (
            <div className="mt-3 divide-y divide-[#1F4D3A]/10">
              {bookings.map((bk) => (
                <div key={bk.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-[#1F4D3A]">{bk.equipmentName}</p>
                    <p className="text-[#8B674A] font-mono tabular-nums">
                      {bk.date} · {bk.hours} hrs · ₹{bk.totalCostInr.toLocaleString('en-IN')} · Status: {bk.status}
                    </p>
                  </div>
                  {bk.status !== 'Cancelled' && (
                    <button
                      type="button"
                      onClick={async () => {
                        setMachineryError(null);
                        try {
                          await apiFetch(`/api/equipment/bookings/${bk.id}/cancel`, { method: 'PUT' });
                          onCancelBooking(bk.id);
                        } catch (errObj: any) {
                          setMachineryError(errObj.message || 'Unable to cancel booking.');
                        }
                      }}
                      className="rounded-lg border border-[#C9784A]/40 px-3 py-1 text-xs font-semibold text-[#C9784A] hover:bg-[#C9784A]/10 cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // Marketplace mode (KISAN SETU Direct Crop Market)
  const filteredListings = listings.filter((l) => {
    const matchText =
      l.crop.toLowerCase().includes(mktSearch.toLowerCase()) ||
      l.location.toLowerCase().includes(mktSearch.toLowerCase()) ||
      l.sellerName.toLowerCase().includes(mktSearch.toLowerCase());
    const matchGrade = gradeFilter === 'All' || l.qualityGrade === gradeFilter;
    return l.status !== 'flagged' && matchText && matchGrade;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1F4D3A]">KISAN SETU Direct Crop Market</h1>
          <p className="text-sm text-[#27332C]/75">
            Buy fresh crops directly from identity-verified farmers or set fair prices using mandi benchmarks. Protected by AI Anti-Scam Crop Surveys.
          </p>
        </div>

        {user.role !== 'customer' && (
          <button
            type="button"
            onClick={() => {
              setShowAddForm((v) => !v);
              setSurveyBlockedFlags(null);
              setListingError(null);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1F4D3A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#163829] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{showAddForm ? 'Close Seller Form' : 'Sell Your Crop (AI Verified)'}</span>
          </button>
        )}
      </div>

      {marketBanner && (
        <div className="flex items-start justify-between gap-3 rounded-xl bg-[#DCE8D5] border border-[#6DAB72] px-4 py-3 text-xs font-semibold text-[#1F4D3A]">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#1F4D3A]" />
            <span>{marketBanner}</span>
          </div>
          <button type="button" onClick={() => setMarketBanner(null)} className="text-[#1F4D3A]/70 hover:text-[#1F4D3A] cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {actionError && (
        <div className="rounded-xl bg-[#C9784A]/10 border border-[#C9784A]/40 px-4 py-3 text-xs font-medium text-[#8B4722]">
          {actionError}
        </div>
      )}

      {/* Sell Your Crop + Live Price Analyzer + Mandatory AI Anti-Scam Verification Survey */}
      {showAddForm && (
        <form
          onSubmit={handleVerifyAndPublishListing}
          className="rounded-2xl border border-[#1F4D3A]/20 bg-white p-5 sm:p-6 space-y-5 text-xs shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1F4D3A]/10 pb-3">
            <div>
              <h2 className="font-display text-lg font-bold text-[#1F4D3A]">
                Step 1: Crop Details & Mandi Price Analysis
              </h2>
              <p className="text-[#27332C]/70">
                Your identity photo and verified contact details will appear on this listing.
              </p>
            </div>
            <div className="flex items-center gap-2 rounded-full border border-[#1F4D3A]/15 bg-[#F8F6EF] px-3 py-1">
              {user.photoUrl ? (
                <img src={user.photoUrl} alt={user.name} className="h-6 w-6 rounded-full object-cover" />
              ) : (
                <span className="h-6 w-6 rounded-full bg-[#1F4D3A] text-white text-[10px] font-bold flex items-center justify-center">
                  {user.name.charAt(0).toUpperCase()}
                </span>
              )}
              <span className="font-semibold text-[#1F4D3A]">{user.name}</span>
              <ShieldCheck className={`w-3.5 h-3.5 ${hasVerifiedFarmerPhoto ? 'text-[#6DAB72]' : 'text-[#C9784A]'}`} />
            </div>
          </div>

          {!hasVerifiedFarmerPhoto && (
            <div className="rounded-xl border border-[#C9784A]/45 bg-[#C9784A]/10 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-bold text-[#8B4722]">Compulsory Farmer Identity Photo Missing</p>
                  <p className="text-[11px] text-[#27332C]/85">
                    Upload or capture your own personal photo to sell crops on KISAN SETU. Google, stock, and website photos are automatically blocked by AI.
                  </p>
                </div>
                <div className="flex gap-2">
                  <label className="rounded-lg border border-[#1F4D3A]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#1F4D3A] hover:bg-[#DCE8D5]/50 cursor-pointer">
                    {sellerPhotoVerifying ? 'Checking...' : 'Take Selfie'}
                    <input
                      type="file"
                      accept="image/*"
                      capture="user"
                      onChange={(e) => void handleSellerIdentityPhotoUpload(e)}
                      className="hidden"
                    />
                  </label>
                  <label className="rounded-lg bg-[#1F4D3A] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#163829] cursor-pointer">
                    {sellerPhotoVerifying ? 'Checking...' : 'Upload Photo'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleSellerIdentityPhotoUpload(e)}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
              {sellerPhotoStatus.msg && (
                <p className={`text-[11px] font-semibold ${sellerPhotoStatus.type === 'err' ? 'text-[#8B4722]' : 'text-[#1F4D3A]'}`}>
                  {sellerPhotoStatus.msg}
                </p>
              )}
            </div>
          )}

          {listingError && (
            <div className="rounded-lg bg-[#C9784A]/15 border border-[#C9784A]/40 px-3.5 py-2.5 text-xs font-semibold text-[#8B4722]">
              {listingError}
            </div>
          )}

          {surveyBlockedFlags && (
            <div
              role="alert"
              className="rounded-xl border border-red-300 bg-red-50 p-4 text-xs text-red-900 space-y-2"
            >
              <div className="flex items-center gap-2 font-bold text-red-900">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Listing Blocked by KISAN SETU Anti-Scam Protection</span>
              </div>
              <ul className="list-disc pl-5 space-y-1">
                {surveyBlockedFlags.map((flag, i) => (
                  <li key={i}>{flag}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-[#1F4D3A] mb-1">Crop & Variety</label>
              <input
                type="text"
                required
                placeholder="e.g. Basmati Rice 1121 / Sharbati Wheat"
                value={listingForm.crop}
                onChange={(e) => setListingForm((p) => ({ ...p, crop: e.target.value }))}
                className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#1F4D3A] mb-1">Quantity (Quintals)</label>
              <input
                type="number"
                required
                min="1"
                placeholder="e.g. 25"
                value={listingForm.quantityQuintals}
                onChange={(e) => setListingForm((p) => ({ ...p, quantityQuintals: e.target.value }))}
                className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#1F4D3A] mb-1">Asking Price (₹ / Quintal)</label>
              <input
                type="number"
                required
                min="1"
                placeholder="e.g. 2850"
                value={listingForm.pricePerQuintal}
                onChange={(e) => setListingForm((p) => ({ ...p, pricePerQuintal: e.target.value }))}
                className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm font-mono"
              />
            </div>
          </div>

          {/* Live Market Price Analyzer Widget */}
          <div className="rounded-xl border border-[#1F4D3A]/15 bg-[#F8F6EF] p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold text-[#1F4D3A]">
                <TrendingUp className="w-4 h-4 text-[#6DAB72]" />
                <span>Market Price Analysis & Smart Pricing</span>
              </div>
              {priceAnalysis.matchedCrop && (
                <span className="font-mono text-[11px] font-semibold text-[#8B674A]">
                  Benchmark: {priceAnalysis.matchedCrop} ({priceAnalysis.matchedMandi})
                </span>
              )}
            </div>

            <p className="text-xs text-[#27332C]/85">{priceAnalysis.guidance}</p>

            {priceAnalysis.minPrice && priceAnalysis.modalPrice && priceAnalysis.maxPrice && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setListingForm((p) => ({ ...p, pricePerQuintal: String(priceAnalysis.minPrice) }))}
                  className="rounded-lg border border-[#1F4D3A]/20 bg-white px-2.5 py-1 text-[11px] font-mono font-semibold text-[#1F4D3A] hover:bg-[#DCE8D5]/60 cursor-pointer"
                >
                  Set Min ₹{priceAnalysis.minPrice}
                </button>
                <button
                  type="button"
                  onClick={() => setListingForm((p) => ({ ...p, pricePerQuintal: String(priceAnalysis.modalPrice) }))}
                  className="rounded-lg border border-[#1F4D3A] bg-[#1F4D3A] px-2.5 py-1 text-[11px] font-mono font-semibold text-white hover:bg-[#163829] cursor-pointer"
                >
                  Set Fair Modal ₹{priceAnalysis.modalPrice}
                </button>
                <button
                  type="button"
                  onClick={() => setListingForm((p) => ({ ...p, pricePerQuintal: String(priceAnalysis.maxPrice) }))}
                  className="rounded-lg border border-[#1F4D3A]/20 bg-white px-2.5 py-1 text-[11px] font-mono font-semibold text-[#1F4D3A] hover:bg-[#DCE8D5]/60 cursor-pointer"
                >
                  Set Top ₹{priceAnalysis.maxPrice}
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-[#1F4D3A] mb-1">Quality Grade</label>
              <select
                value={listingForm.qualityGrade}
                onChange={(e) => setListingForm((p) => ({ ...p, qualityGrade: e.target.value as any }))}
                className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
              >
                <option value="Grade A">Grade A</option>
                <option value="Grade B">Grade B</option>
                <option value="Organic Certified">Organic Certified</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-[#1F4D3A] mb-1">Farm Location</label>
              <input
                type="text"
                required
                placeholder="District, State"
                value={listingForm.location}
                onChange={(e) => setListingForm((p) => ({ ...p, location: e.target.value }))}
                className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#1F4D3A] mb-1">Available From</label>
              <input
                type="date"
                value={listingForm.availableFrom}
                onChange={(e) => setListingForm((p) => ({ ...p, availableFrom: e.target.value }))}
                className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-[#1F4D3A] mb-1">
                Harvest Quality, Packaging & Storage Notes (min 15 chars)
              </label>
              <textarea
                rows={2}
                required
                placeholder="Describe grain purity, moisture level, packaging bags, and sample pickup hours..."
                value={listingForm.description}
                onChange={(e) => setListingForm((p) => ({ ...p, description: e.target.value }))}
                className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
              />
            </div>
            <div className="rounded-xl border border-[#1F4D3A]/15 bg-[#F8F6EF] p-3 flex items-center gap-3">
              {listingForm.imageUrl ? (
                <img src={listingForm.imageUrl} alt="Crop preview" className="h-12 w-12 rounded-lg object-cover shrink-0" />
              ) : (
                <Camera className="w-6 h-6 text-[#1F4D3A]/60 shrink-0" />
              )}
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-[#1F4D3A]">Crop Photo</p>
                <label className="mt-1 inline-block rounded-md border border-[#1F4D3A]/25 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#1F4D3A] hover:bg-[#DCE8D5]/50 cursor-pointer">
                  {listingForm.imageUrl ? 'Change Photo' : 'Upload Photo'}
                  <input type="file" accept="image/*" onChange={(e) => void handleCropPhotoSelect(e)} className="hidden" />
                </label>
              </div>
            </div>
          </div>

          {/* Step 2: Mandatory AI Anti-Scam Crop Survey */}
          <div className="rounded-xl border border-[#1F4D3A]/20 bg-[#DCE8D5]/30 p-4 space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#1F4D3A]" />
              <h3 className="font-display text-sm font-bold text-[#1F4D3A]">
                Step 2: Mandatory AI Crop Verification & Anti-Scam Survey
              </h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block font-semibold text-[#1F4D3A] mb-1">Harvest Status</label>
                <select
                  value={surveyAnswers.harvestStatus}
                  onChange={(e) => setSurveyAnswers((p) => ({ ...p, harvestStatus: e.target.value as any }))}
                  className="w-full rounded-lg border border-[#1F4D3A]/20 bg-white px-2.5 py-2 text-xs"
                >
                  <option value="Ready at Farm / Warehouse">Ready at Farm / Warehouse</option>
                  <option value="Harvesting This Week">Harvesting This Week</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-[#1F4D3A] mb-1">Moisture (%)</label>
                <input
                  type="number"
                  min="2"
                  max="90"
                  step="0.5"
                  value={surveyAnswers.moisturePercent}
                  onChange={(e) => setSurveyAnswers((p) => ({ ...p, moisturePercent: Number(e.target.value) }))}
                  className="w-full rounded-lg border border-[#1F4D3A]/20 bg-white px-2.5 py-2 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#1F4D3A] mb-1">Origin District</label>
                <input
                  type="text"
                  required
                  value={surveyAnswers.originDistrict}
                  onChange={(e) => setSurveyAnswers((p) => ({ ...p, originDistrict: e.target.value }))}
                  className="w-full rounded-lg border border-[#1F4D3A]/20 bg-white px-2.5 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#1F4D3A] mb-1">Dispatch Days</label>
                <input
                  type="number"
                  min="1"
                  max="30"
                  value={surveyAnswers.directDispatchDays}
                  onChange={(e) => setSurveyAnswers((p) => ({ ...p, directDispatchDays: Number(e.target.value) }))}
                  className="w-full rounded-lg border border-[#1F4D3A]/20 bg-white px-2.5 py-2 text-xs font-mono"
                />
              </div>
            </div>
            <label className="flex items-start gap-2.5 pt-1 text-xs text-[#1F4D3A] cursor-pointer">
              <input
                type="checkbox"
                checked={surveyAnswers.inspectionAllowed}
                onChange={(e) => setSurveyAnswers((p) => ({ ...p, inspectionAllowed: e.target.checked }))}
                className="mt-0.5 h-4 w-4 accent-[#1F4D3A]"
              />
              <span>
                <strong>Physical / sample quality inspection allowed before payment</strong> (Required by KISAN SETU Anti-Scam Policy — no advance-only listings permitted).
              </span>
            </label>
          </div>

          <div className="space-y-2.5">
            <div>
              <label htmlFor="seller-otp-contact" className="block font-semibold text-[#1F4D3A] mb-1">
                Seller Phone or Email for Buyer Coordination &amp; OTP Verification *
              </label>
              <input
                id="seller-otp-contact"
                type="text"
                required
                value={sellerOtpContact}
                onChange={(e) => setSellerOtpContact(e.target.value)}
                placeholder="e.g. +91-9876543210 or your@gmail.com"
                className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
              />
            </div>
            <FormOtpVerification
              contact={sellerOtpContact}
              purpose="marketplace"
              verifiedToken={sellerOtpToken}
              verifiedForContact={sellerOtpFor}
              onVerified={(tok, vc) => {
                setSellerOtpToken(tok);
                setSellerOtpFor(vc);
                setListingError(null);
              }}
              onReset={() => {
                setSellerOtpToken(null);
                setSellerOtpFor(null);
              }}
              label="Seller Form OTP Verification (Required Before Publishing *)"
              compact
            />
          </div>

          <button
            type="submit"
            disabled={verifyingListing || !sellerOtpToken}
            className="inline-flex items-center gap-2 rounded-lg bg-[#1F4D3A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#163829] disabled:opacity-55 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4 text-[#6DAB72]" />
            <span>{verifyingListing ? 'Running AI Anti-Scam Survey...' : 'Run AI Verification Survey & Publish'}</span>
          </button>
        </form>
      )}

      {/* Search & Grade Filter */}
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="text"
          value={mktSearch}
          onChange={(e) => setMktSearch(e.target.value)}
          placeholder="Search crop, district, or farmer name..."
          className="rounded-lg border border-[#1F4D3A]/20 bg-white px-3.5 py-2 text-sm w-full sm:w-72"
        />
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#DCE8D5]/60 p-1">
          {['All', 'Grade A', 'Grade B', 'Organic Certified'].map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGradeFilter(g)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                gradeFilter === g ? 'bg-white text-[#1F4D3A] shadow-sm' : 'text-[#27332C]/75'
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      {/* Listings Grid or Empty State */}
      {filteredListings.length === 0 ? (
        <div className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-8 text-center space-y-3">
          <ShoppingBag className="w-9 h-9 text-[#1F4D3A]/45 mx-auto" aria-hidden="true" />
          <h2 className="font-display text-lg font-bold text-[#1F4D3A]">
            {listings.filter((l) => l.status !== 'flagged').length === 0
              ? 'No Live Farmer Crop Listings Yet'
              : 'No Crops Match Your Current Search or Filter'}
          </h2>
          <p className="text-xs sm:text-sm text-[#27332C]/75 max-w-lg mx-auto">
            {listings.filter((l) => l.status !== 'flagged').length === 0
              ? user.role === 'customer'
                ? 'Only real, identity-verified farmers appear here after passing OTP verification and the AI Anti-Scam Crop Survey.'
                : 'Only real, identity-verified farmers appear in the KISAN SETU Market. Be the first to publish your harvest with your verified farmer photo and fair mandi-benchmarked pricing.'
              : 'Try clearing your search term or selecting "All" quality grades to see available farmer crops.'}
          </p>
          {listings.filter((l) => l.status !== 'flagged').length === 0 && user.role !== 'customer' && !showAddForm && (
            <button
              type="button"
              onClick={() => {
                setShowAddForm(true);
                setSurveyBlockedFlags(null);
                setListingError(null);
              }}
              className="inline-flex items-center gap-2 rounded-lg bg-[#1F4D3A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#163829] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Sell Your Crop (AI Verified)</span>
            </button>
          )}
          {listings.filter((l) => l.status !== 'flagged').length > 0 && (
            <button
              type="button"
              onClick={() => {
                setMktSearch('');
                setGradeFilter('All');
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#1F4D3A]/20 bg-[#F8F6EF] px-4 py-2 text-xs font-semibold text-[#1F4D3A] hover:bg-[#DCE8D5]/50 cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredListings.map((item) => {
          const isOwnListing = item.sellerId === user.id;
          const isSold = item.status === 'sold' || item.quantityQuintals <= 0;
          const sellerPortrait = item.sellerPhotoUrl;

          return (
            <div
              key={item.id}
              className="group rounded-2xl border border-[#1F4D3A]/15 bg-white overflow-hidden flex flex-col justify-between shadow-xs"
            >
              <div>
                <div className="relative overflow-hidden h-40 bg-[#F8F6EF]">
                  <img
                    src={item.imageUrl || '/src/assets/images/harvest_grain_produce_1795511550483.jpg'}
                    alt={item.crop}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  {item.aiSurvey?.passed && (
                    <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-md bg-[#1F4D3A]/90 px-2 py-1 text-[10px] font-semibold text-white">
                      <ShieldCheck className="w-3 h-3 text-[#6DAB72]" />
                      AI Verified · {item.aiSurvey.trustScore}/100
                    </span>
                  )}
                  {isSold && (
                    <span className="absolute top-2.5 right-2.5 rounded-md bg-[#8B674A] px-2 py-1 text-[10px] font-bold text-white">
                      SOLD OUT
                    </span>
                  )}
                </div>

                <div className="p-4 space-y-3">
                  {/* Farmer Seller Identity Photo & Verified Badge */}
                  <div className="flex items-center gap-2.5 rounded-xl bg-[#F8F6EF] p-2.5 border border-[#1F4D3A]/10">
                    {sellerPortrait ? (
                      <img
                        src={sellerPortrait}
                        alt={`${item.sellerName} — Verified Farmer`}
                        className="h-11 w-11 rounded-full object-cover border-2 border-[#6DAB72] shrink-0"
                      />
                    ) : (
                      <div className="h-11 w-11 rounded-full bg-[#1F4D3A] text-white font-display font-bold flex items-center justify-center border-2 border-[#6DAB72] shrink-0">
                        {item.sellerName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1">
                        <p className="text-xs font-bold text-[#1F4D3A] truncate">{item.sellerName}</p>
                        {item.sellerVerified !== false && (
                          <span title="Verified Farmer Identity" className="inline-flex shrink-0">
                            <ShieldCheck className="w-3.5 h-3.5 text-[#1F4D3A]" />
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#8B674A] truncate">
                        Verified Farmer · {item.location}
                      </p>
                    </div>
                  </div>

                  <div>
                    <p className="text-[11px] font-medium text-[#8B674A]">
                      {item.qualityGrade} · Available {item.availableFrom}
                    </p>
                    <h2 className="mt-0.5 font-display text-lg font-bold text-[#1F4D3A]">{item.crop}</h2>
                    <p className="mt-1 font-mono text-sm font-bold text-[#1F4D3A] tabular-nums">
                      ₹{item.pricePerQuintal.toLocaleString('en-IN')}/qtl · {item.quantityQuintals} qtl left
                    </p>
                    <p className="mt-1.5 text-xs text-[#27332C]/80 leading-relaxed">{item.description}</p>
                  </div>

                  {((item.orders?.length ?? 0) > 0 || item.enquiries.length > 0) && (
                    <div className="rounded-lg bg-[#DCE8D5]/35 px-3 py-2 text-[11px] text-[#1F4D3A] space-y-1">
                      {(item.orders?.length ?? 0) > 0 && (
                        <p className="font-semibold">
                          {item.orders!.length} direct purchase order(s)
                        </p>
                      )}
                      {item.enquiries.length > 0 && (
                        <p className="font-medium text-[#8B674A]">
                          {item.enquiries.length} buyer enquiry/offer(s)
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="p-4 pt-0 flex items-center gap-2">
                {!isOwnListing ? (
                  <>
                    <button
                      type="button"
                      disabled={isSold}
                      onClick={() => {
                        setBuyError(null);
                        setBuyForm({
                          quantityQuintals: String(Math.min(5, Math.max(1, item.quantityQuintals))),
                          deliveryMode: 'Farm Gate Pickup',
                          buyerContact: user.phone || user.email || '',
                          note: '',
                        });
                        setBuyModalListing(item);
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#1F4D3A] py-2 px-2.5 text-xs font-semibold text-white hover:bg-[#163829] disabled:opacity-40 cursor-pointer"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>{isSold ? 'Sold Out' : 'Buy Direct'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setOfferError(null);
                        setOfferForm({
                          price: String(item.pricePerQuintal),
                          buyerContact: user.phone || user.email || '',
                          message: '',
                        });
                        setContactModalListing(item);
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#1F4D3A]/25 bg-[#F8F6EF] py-2 px-2.5 text-xs font-semibold text-[#1F4D3A] hover:bg-[#DCE8D5]/60 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>Contact Farmer</span>
                    </button>
                    <button
                      type="button"
                      title="Report suspicious listing"
                      onClick={async () => {
                        setActionError(null);
                        try {
                          await apiFetch(`/api/marketplace/${item.id}/report`, { method: 'POST' });
                          onDeleteListing(item.id);
                        } catch (errObj: any) {
                          setActionError(errObj.message || 'Unable to report listing.');
                        }
                      }}
                      className="rounded-lg border border-[#1F4D3A]/20 p-2 text-[#27332C]/60 hover:text-[#C9784A] cursor-pointer"
                    >
                      <Flag className="w-4 h-4" />
                    </button>
                  </>
                ) : (
                  <>
                    <span className="flex-1 rounded-lg bg-[#DCE8D5]/55 py-2 px-3 text-center text-xs font-semibold text-[#1F4D3A]">
                      Your Active Listing
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        setActionError(null);
                        try {
                          await apiFetch(`/api/marketplace/${item.id}`, { method: 'DELETE' });
                          onDeleteListing(item.id);
                        } catch (errObj: any) {
                          setActionError(errObj.message || 'Unable to delete listing.');
                        }
                      }}
                      aria-label={`Delete listing ${item.crop}`}
                      className="rounded-lg border border-[#1F4D3A]/20 p-2 text-[#C9784A] hover:bg-[#C9784A]/10 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
      )}

      {/* Buy Direct Modal */}
      {buyModalListing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={handlePlaceDirectOrder} className="w-full max-w-md rounded-2xl bg-white p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-3 border-b border-[#1F4D3A]/10 pb-3">
              {buyModalListing.sellerPhotoUrl ? (
                <img
                  src={buyModalListing.sellerPhotoUrl}
                  alt={buyModalListing.sellerName}
                  className="h-12 w-12 rounded-full object-cover border border-[#6DAB72]"
                />
              ) : (
                <div className="h-12 w-12 rounded-full bg-[#1F4D3A] text-white font-display font-bold flex items-center justify-center border border-[#6DAB72] shrink-0">
                  {buyModalListing.sellerName.charAt(0).toUpperCase()}
                </div>
              )}
              <div>
                <h3 className="font-display text-lg font-bold text-[#1F4D3A]">Buy Directly from Farmer</h3>
                <p className="text-xs text-[#8B674A]">
                  {buyModalListing.crop} · {buyModalListing.sellerName} ({buyModalListing.location})
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-[#1F4D3A] mb-1">
                  Quantity (max {buyModalListing.quantityQuintals} qtl)
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  max={buyModalListing.quantityQuintals}
                  step="1"
                  value={buyForm.quantityQuintals}
                  onChange={(e) => setBuyForm((p) => ({ ...p, quantityQuintals: e.target.value }))}
                  className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#1F4D3A] mb-1">Delivery Option</label>
                <select
                  value={buyForm.deliveryMode}
                  onChange={(e) => setBuyForm((p) => ({ ...p, deliveryMode: e.target.value as any }))}
                  className="w-full rounded-lg border border-[#1F4D3A]/20 px-2.5 py-2 text-xs"
                >
                  <option value="Farm Gate Pickup">Farm Gate Pickup</option>
                  <option value="Local Mandi Delivery">Local Mandi Delivery</option>
                </select>
              </div>
            </div>

            <div className="rounded-xl bg-[#F8F6EF] p-3 flex items-center justify-between text-xs">
              <span className="font-semibold text-[#1F4D3A]">Estimated Direct Order Total</span>
              <span className="font-mono text-base font-bold text-[#1F4D3A] tabular-nums">
                ₹{Math.round(Number(buyForm.quantityQuintals || 0) * buyModalListing.pricePerQuintal).toLocaleString('en-IN')}
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1F4D3A] mb-1">Your Contact Phone or Email</label>
              <input
                type="text"
                required
                value={buyForm.buyerContact}
                onChange={(e) => setBuyForm((p) => ({ ...p, buyerContact: e.target.value }))}
                placeholder="+91-98... or your@gmail.com"
                className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1F4D3A] mb-1">Pickup / Inspection Note</label>
              <textarea
                rows={2}
                value={buyForm.note}
                onChange={(e) => setBuyForm((p) => ({ ...p, note: e.target.value }))}
                placeholder="Preferred inspection date, bag requirement, or transport vehicle details"
                className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
              />
            </div>

            {buyError && <p className="text-xs font-medium text-[#C9784A]">{buyError}</p>}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setBuyModalListing(null)}
                className="rounded-lg border border-[#1F4D3A]/20 px-4 py-2 text-xs font-semibold text-[#1F4D3A] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={buySubmitting}
                className="rounded-lg bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#163829] cursor-pointer"
              >
                {buySubmitting ? 'Confirming...' : 'Confirm Direct Purchase'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Contact Farmer Modal */}
      {contactModalListing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form onSubmit={handleSendOffer} className="w-full max-w-md rounded-2xl bg-white p-6 space-y-3.5 shadow-xl">
            <div className="flex items-center gap-3 border-b border-[#1F4D3A]/10 pb-3">
              {contactModalListing.sellerPhotoUrl ? (
                <img
                  src={contactModalListing.sellerPhotoUrl}
                  alt={contactModalListing.sellerName}
                  className="h-14 w-14 rounded-full object-cover border-2 border-[#6DAB72]"
                />
              ) : (
                <div className="h-14 w-14 rounded-full bg-[#1F4D3A] text-white font-display text-lg font-bold flex items-center justify-center border-2 border-[#6DAB72] shrink-0">
                  {contactModalListing.sellerName.charAt(0).toUpperCase()}
                </div>
              )}
              <div>
                <h3 className="font-display text-lg font-bold text-[#1F4D3A]">
                  Contact {contactModalListing.sellerName}
                </h3>
                <p className="text-xs text-[#8B674A]">
                  {contactModalListing.crop} · {contactModalListing.location}
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-[#F8F6EF] p-3 text-xs space-y-1.5 border border-[#1F4D3A]/10">
              <p className="font-semibold text-[#1F4D3A]">Verified Farmer Direct Contact Details:</p>
              {contactModalListing.sellerPhone && (
                <p className="flex items-center gap-2 font-mono text-[#27332C]">
                  <Phone className="w-3.5 h-3.5 text-[#1F4D3A]" />
                  <span>{contactModalListing.sellerPhone}</span>
                </p>
              )}
              {contactModalListing.sellerEmail && (
                <p className="flex items-center gap-2 text-[#27332C]">
                  <Mail className="w-3.5 h-3.5 text-[#1F4D3A]" />
                  <span>{contactModalListing.sellerEmail}</span>
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#1F4D3A] mb-1">Offer Price (₹ / qtl)</label>
                <input
                  type="number"
                  min="0"
                  value={offerForm.price}
                  onChange={(e) => setOfferForm((p) => ({ ...p, price: e.target.value }))}
                  className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#1F4D3A] mb-1">Your Phone / Email</label>
                <input
                  type="text"
                  required
                  value={offerForm.buyerContact}
                  onChange={(e) => setOfferForm((p) => ({ ...p, buyerContact: e.target.value }))}
                  className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#1F4D3A] mb-1">Message to Farmer</label>
              <textarea
                rows={3}
                required
                value={offerForm.message}
                onChange={(e) => setOfferForm((p) => ({ ...p, message: e.target.value }))}
                placeholder="Ask about crop moisture, sample inspection visit, packaging, or delivery terms..."
                className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
              />
            </div>
            {offerError && <p className="text-xs font-medium text-[#C9784A]">{offerError}</p>}
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setOfferError(null);
                  setContactModalListing(null);
                }}
                className="rounded-lg border border-[#1F4D3A]/20 px-4 py-2 text-xs font-semibold text-[#1F4D3A] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#1F4D3A] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Send Message
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

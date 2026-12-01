import React, { useEffect, useState } from 'react';
import { Bell, Check, Shield, Trash2, Camera, Mail, UserCheck } from 'lucide-react';
import type { AppNotification, FarmerProfile, LandUnit, Language } from '../../types/agri';
import { FARMER_PORTRAIT_IMAGES, INDIAN_LOCATIONS } from '../../data/agriReferenceData';
import { apiFetch } from '../../utils/apiClient';
import { checkImageFilenameNotStock, validateUploadedFarmerPhotoDataUrl } from '../../utils/agriLogic';
import { compressImageFile } from '../../utils/imageCompress';
import { syncUserToFirestore } from '../../lib/firebase';
import { LanguageOptGroups } from '../common/LanguageOptGroups';

interface SettingsNotificationsAdminViewProps {
  mode: 'notifications' | 'settings' | 'admin';
  user: FarmerProfile;
  language: Language;
  notifications: AppNotification[];
  onChangeLanguage: (lang: Language) => void;
  onUpdateUser: (u: FarmerProfile) => void;
  onMarkNotificationRead: (id: string) => void;
  onAccountDeleted: () => void;
}

export const SettingsNotificationsAdminView: React.FC<SettingsNotificationsAdminViewProps> = ({
  mode,
  user,
  language,
  notifications,
  onChangeLanguage,
  onUpdateUser,
  onMarkNotificationRead,
  onAccountDeleted,
}) => {
  const [form, setForm] = useState({
    name: user.name,
    phone: user.phone || '',
    photoUrl: user.photoUrl || '',
    state: user.state,
    district: user.district,
    village: user.village,
    landArea: user.landArea,
    landUnit: user.landUnit as LandUnit,
    soilType: user.soilType,
    waterSource: user.waterSource,
  });
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const [photoFileName, setPhotoFileName] = useState<string | undefined>(undefined);
  const [photoVerifying, setPhotoVerifying] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [notifError, setNotifError] = useState<string | null>(null);

  // Admin state
  const [adminData, setAdminData] = useState<any>(null);
  const [adminHealth, setAdminHealth] = useState<any>(null);
  const [adminErr, setAdminErr] = useState<string | null>(null);
  const [adminActionMsg, setAdminActionMsg] = useState<string | null>(null);

  useEffect(() => {
    setForm({
      name: user.name,
      phone: user.phone || '',
      photoUrl: user.photoUrl || '',
      state: user.state,
      district: user.district,
      village: user.village,
      landArea: user.landArea,
      landUnit: user.landUnit as LandUnit,
      soilType: user.soilType,
      waterSource: user.waterSource,
    });
  }, [user]);

  useEffect(() => {
    if (mode === 'admin' && user.role === 'admin') {
      setAdminErr(null);
      Promise.all([apiFetch('/api/admin/overview'), apiFetch('/api/health')])
        .then(([ov, hl]) => {
          setAdminData(ov);
          setAdminHealth(hl);
        })
        .catch((e) => setAdminErr(e.message));
    }
  }, [mode, user.role]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrMsg(null);
    setSaveMsg(null);
    const nameCheck = checkImageFilenameNotStock(file.name);
    if (!nameCheck.valid) {
      setErrMsg(nameCheck.reason || 'Stock or Google image filenames are not allowed.');
      return;
    }
    setPhotoVerifying(true);
    try {
      const compressed = await compressImageFile(file, 320, 0.82);
      const formatCheck = validateUploadedFarmerPhotoDataUrl(compressed.base64, {
        required: true,
        fileName: file.name,
      });
      if (!formatCheck.valid) {
        setErrMsg(formatCheck.reason || 'Invalid photograph format.');
        return;
      }
      const res = await apiFetch<{ approved: boolean; reason: string }>('/api/ai/verify-farmer-photo', {
        method: 'POST',
        body: JSON.stringify({ photoBase64: compressed.base64, fileName: file.name }),
      });
      if (!res.approved) {
        setErrMsg(res.reason || 'Photo rejected by AI authenticator. Google or stock images are not allowed.');
        return;
      }
      setPhotoFileName(file.name);
      setForm((p) => ({ ...p, photoUrl: compressed.base64 }));
      setSaveMsg(`AI Photo Verified: ${res.reason}`);
    } catch (err: any) {
      setErrMsg(err?.message || 'Could not process or verify profile photograph.');
    } finally {
      setPhotoVerifying(false);
    }
  };

  const handleModerateListing = async (id: string, nextStatus: 'active' | 'flagged') => {
    setAdminErr(null);
    setAdminActionMsg(null);
    try {
      const res = await apiFetch<{ item: any }>(`/api/admin/marketplace/${id}/moderate`, {
        method: 'PUT',
        body: JSON.stringify({ status: nextStatus }),
      });
      setAdminData((prev: any) => {
        if (!prev) return prev;
        const nextListings = prev.marketplace.map((l: any) => (l.id === id ? res.item : l));
        return {
          ...prev,
          marketplace: nextListings,
          stats: {
            ...prev.stats,
            flaggedListings: nextListings.filter((l: any) => l.status === 'flagged').length,
          },
        };
      });
      setAdminActionMsg(`Listing marked as ${nextStatus}.`);
    } catch (err: any) {
      setAdminErr(err.message || 'Unable to moderate marketplace listing.');
    }
  };

  const handleDeleteCommunityPost = async (id: string) => {
    setAdminErr(null);
    setAdminActionMsg(null);
    try {
      await apiFetch(`/api/admin/community/${id}`, { method: 'DELETE' });
      setAdminData((prev: any) => {
        if (!prev) return prev;
        const nextPosts = prev.communityPosts.filter((p: any) => p.id !== id);
        return {
          ...prev,
          communityPosts: nextPosts,
          stats: {
            ...prev.stats,
            reportedPosts: nextPosts.filter((p: any) => p.reported).length,
          },
        };
      });
      setAdminActionMsg('Community post removed.');
    } catch (err: any) {
      setAdminErr(err.message || 'Unable to remove community post.');
    }
  };

  if (mode === 'notifications') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1F4D3A]">Reminders & Market Notifications</h1>
          <p className="text-sm text-[#27332C]/75">
            Irrigation alerts, direct crop purchase orders, and marketplace buyer messages.
          </p>
        </div>

        {notifError && (
          <div className="rounded-xl border border-[#C9784A]/40 bg-[#C9784A]/10 px-4 py-3 text-xs font-medium text-[#8B4722]">
            {notifError}
          </div>
        )}

        <div className="rounded-2xl border border-[#1F4D3A]/15 bg-white divide-y divide-[#1F4D3A]/10">
          {notifications.length === 0 ? (
            <p className="p-6 text-sm text-[#27332C]/70">No active notifications.</p>
          ) : (
            notifications.map((n) => (
              <div key={n.id} className={`p-4 sm:p-5 flex items-start justify-between gap-4 ${n.read ? 'opacity-65' : ''}`}>
                <div className="flex items-start gap-3">
                  <Bell className="w-4 h-4 text-[#1F4D3A] mt-1 shrink-0" />
                  <div>
                    <p className="text-xs font-medium text-[#8B674A] uppercase">{n.type}</p>
                    <h2 className="text-sm font-bold text-[#1F4D3A]">{n.title}</h2>
                    <p className="mt-0.5 text-xs text-[#27332C]/80">{n.message}</p>
                  </div>
                </div>
                {!n.read && (
                  <button
                    type="button"
                    onClick={async () => {
                      setNotifError(null);
                      try {
                        await apiFetch(`/api/notifications/${n.id}/read`, { method: 'PUT' });
                        onMarkNotificationRead(n.id);
                      } catch (err: any) {
                        setNotifError(err.message || 'Unable to mark notification as read.');
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#1F4D3A]/20 px-3 py-1.5 text-xs font-semibold text-[#1F4D3A] hover:bg-[#DCE8D5]/50 shrink-0 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Mark Read</span>
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  if (mode === 'admin') {
    if (user.role !== 'admin') {
      return (
        <div className="rounded-2xl border border-[#C9784A]/40 bg-white p-8 text-center">
          <Shield className="w-8 h-8 text-[#C9784A] mx-auto" />
          <h1 className="mt-3 font-display text-xl font-bold text-[#1F4D3A]">Administrator Access Restricted</h1>
          <p className="mt-1 text-sm text-[#27332C]/75">
            This panel requires the administrator role (OM Prasad · o5934492@gmail.com).
          </p>
        </div>
      );
    }

    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-[#1F4D3A]">KISAN SETU Administrator Console</h1>
          <p className="text-sm text-[#27332C]/75">
            Role-protected management for verified farmer &amp; buyer accounts, OTP-verified enquiries, AI marketplace moderation, and service health.
          </p>
        </div>

        {adminErr && <p className="text-xs font-medium text-[#C9784A]">{adminErr}</p>}
        {adminActionMsg && <p className="text-xs font-semibold text-[#1F4D3A]">{adminActionMsg}</p>}

        {adminData && (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
              <div className="rounded-xl border border-[#1F4D3A]/15 bg-white p-4">
                <p className="text-xs text-[#8B674A]">Registered Accounts</p>
                <p className="mt-1 font-mono text-2xl font-bold text-[#1F4D3A] tabular-nums">{adminData.stats.totalUsers}</p>
              </div>
              <div className="rounded-xl border border-[#1F4D3A]/15 bg-white p-4">
                <p className="text-xs text-[#8B674A]">Total Fields</p>
                <p className="mt-1 font-mono text-2xl font-bold text-[#1F4D3A] tabular-nums">{adminData.stats.totalFields}</p>
              </div>
              <div className="rounded-xl border border-[#1F4D3A]/15 bg-white p-4">
                <p className="text-xs text-[#8B674A]">Marketplace Listings</p>
                <p className="mt-1 font-mono text-2xl font-bold text-[#1F4D3A] tabular-nums">{adminData.stats.totalListings}</p>
              </div>
              <div className="rounded-xl border border-[#1F4D3A]/15 bg-white p-4">
                <p className="text-xs text-[#8B674A]">Expert Requests</p>
                <p className="mt-1 font-mono text-2xl font-bold text-[#1F4D3A] tabular-nums">{adminData.stats.expertAppointments}</p>
              </div>
              <div className="rounded-xl border border-[#1F4D3A]/15 bg-white p-4">
                <p className="text-xs text-[#8B674A]">Verified Enquiries</p>
                <p className="mt-1 font-mono text-2xl font-bold text-[#1F4D3A] tabular-nums">{adminData.stats.totalEnquiries ?? adminData.contactSubmissions?.length ?? 0}</p>
              </div>
            </div>

            {adminHealth && (
              <div className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 text-xs space-y-1.5">
                <h2 className="font-display text-base font-bold text-[#1F4D3A]">Service Configuration Status</h2>
                <p>Weather Service: {adminHealth.weatherProvider}</p>
                <p>Gemini AI API Key: {adminHealth.geminiConfigured ? 'Configured on server' : 'Not configured'}</p>
                <p>Firebase Identity Verification: {adminHealth.firebaseConfigured ? 'Active' : 'Local Mode'}</p>
                <p>
                  Enquiry Email Delivery (SMTP):{' '}
                  {adminHealth.smtpConfigured
                    ? `Active → ${adminHealth.enquiryRecipient || 'o5934492@gmail.com'}`
                    : `Pending SMTP_USER / SMTP_PASS Secrets (Logging enquiries to Console for ${adminHealth.enquiryRecipient || 'o5934492@gmail.com'})`}
                </p>
                <p>Live Mandi Feed: {adminHealth.mandiLiveConfigured ? 'Configured' : 'Reference MSP Snapshot Mode'}</p>
              </div>
            )}

            {/* Received OTP-Verified Enquiries for OM Prasad (o5934492@gmail.com) */}
            <div className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-bold text-[#1F4D3A]">
                    Received Enquiries Inbox (o5934492@gmail.com)
                  </h2>
                  <p className="text-xs text-[#27332C]/70">
                    All OTP-verified enquiries submitted through the KISAN SETU landing form.
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-[#8B674A]">
                  {adminData.contactSubmissions?.length || 0} enquiry(s)
                </span>
              </div>
              {!adminData.contactSubmissions || adminData.contactSubmissions.length === 0 ? (
                <p className="text-xs text-[#27332C]/70">No verified enquiries received yet.</p>
              ) : (
                <div className="divide-y divide-[#1F4D3A]/10 text-xs">
                  {adminData.contactSubmissions.map((sub: any) => (
                    <div key={sub.id} className="py-3 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-bold text-[#1F4D3A]">
                          {sub.name} <span className="font-mono font-normal text-[#8B674A]">({sub.phoneOrEmail})</span>
                        </p>
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                              sub.emailDispatched
                                ? 'bg-emerald-100 text-emerald-900'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {sub.emailDispatched ? 'Emailed to o5934492@gmail.com' : 'Logged (SMTP Pending)'}
                          </span>
                          <span className="font-mono text-[11px] text-[#27332C]/65">
                            {new Date(sub.createdAt).toLocaleString('en-IN')}
                          </span>
                        </div>
                      </div>
                      <p className="text-[#27332C]/85">{sub.message}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 overflow-x-auto">
              <h2 className="font-display text-base font-bold text-[#1F4D3A] mb-3">Registered Accounts & Roles</h2>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#1F4D3A]/15 text-[#8B674A]">
                    <th className="py-2">Name</th>
                    <th className="py-2">Email</th>
                    <th className="py-2">Role</th>
                    <th className="py-2">Location</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1F4D3A]/10">
                  {adminData.users.map((u: FarmerProfile) => (
                    <tr key={u.id}>
                      <td className="py-2 font-semibold text-[#1F4D3A]">{u.name}</td>
                      <td className="py-2 text-[#27332C]/80">{u.email || u.phone || '—'}</td>
                      <td className="py-2 uppercase font-mono">{u.role}</td>
                      <td className="py-2">{u.district}, {u.state}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Marketplace Moderation */}
              <div className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-[#1F4D3A]">Marketplace Moderation</h2>
                  <span className="font-mono text-xs text-[#8B674A] tabular-nums">
                    {adminData.stats.flaggedListings} flagged
                  </span>
                </div>
                {adminData.marketplace?.length === 0 ? (
                  <p className="text-xs text-[#27332C]/70">No marketplace listings to review.</p>
                ) : (
                  <div className="divide-y divide-[#1F4D3A]/10 text-xs">
                    {adminData.marketplace.map((l: any) => (
                      <div key={l.id} className="py-3 flex items-center justify-between gap-3">
                        <div>
                          <p className="font-semibold text-[#1F4D3A]">
                            {l.crop} · ₹{l.pricePerQuintal}/qtl
                          </p>
                          <p className="text-[#8B674A]">
                            {l.sellerName} · {l.location} · Status: {l.status}
                          </p>
                        </div>
                        {l.status === 'active' ? (
                          <button
                            type="button"
                            onClick={() => handleModerateListing(l.id, 'flagged')}
                            className="rounded-lg border border-[#C9784A]/50 px-3 py-1 font-semibold text-[#C9784A] hover:bg-[#C9784A]/10 shrink-0 cursor-pointer"
                          >
                            Flag
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleModerateListing(l.id, 'active')}
                            className="rounded-lg border border-[#1F4D3A]/30 px-3 py-1 font-semibold text-[#1F4D3A] hover:bg-[#DCE8D5]/50 shrink-0 cursor-pointer"
                          >
                            Restore
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Community & Expert Queue */}
              <div className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-[#1F4D3A]">Community Safety Queue</h2>
                  <span className="font-mono text-xs text-[#8B674A] tabular-nums">
                    {adminData.stats.reportedPosts} reported
                  </span>
                </div>
                {adminData.communityPosts?.length === 0 ? (
                  <p className="text-xs text-[#27332C]/70">No community posts available.</p>
                ) : (
                  <div className="divide-y divide-[#1F4D3A]/10 text-xs">
                    {adminData.communityPosts.map((p: any) => (
                      <div key={p.id} className="py-3 flex items-start justify-between gap-3">
                        <div>
                          <p className="font-semibold text-[#1F4D3A]">{p.title}</p>
                          <p className="text-[#8B674A]">
                            {p.authorName} · {p.topic}
                            {p.reported ? ' · Reported' : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteCommunityPost(p.id)}
                          className="rounded-lg border border-[#C9784A]/50 px-3 py-1 font-semibold text-[#C9784A] hover:bg-[#C9784A]/10 shrink-0 cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    );
  }

  // Settings Mode
  const stateOptions = Array.from(new Set(INDIAN_LOCATIONS.map((l) => l.state)));
  const districtOptions = INDIAN_LOCATIONS.filter((l) => l.state === form.state);

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#1F4D3A]">Identity, Profile & Privacy Settings</h1>
        <p className="text-sm text-[#27332C]/75">
          Manage your identity photo shown on Market listings, contact phone, language, and account privacy.
        </p>
      </div>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setSaveMsg(null);
          setErrMsg(null);
          try {
            const res = await apiFetch<{ user: FarmerProfile }>('/api/profile', {
              method: 'PUT',
              body: JSON.stringify({ ...form, photoFileName, preferredLanguage: language }),
            });
            try {
              await syncUserToFirestore(res.user);
            } catch {
              // non-blocking
            }
            onUpdateUser(res.user);
            setSaveMsg('Profile settings saved.');
          } catch (err: any) {
            setErrMsg(err.message);
          }
        }}
        className="rounded-2xl border border-[#1F4D3A]/15 bg-white p-6 space-y-4 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-[#F8F6EF] p-4 border border-[#1F4D3A]/12">
          <div className="flex items-center gap-3">
            {form.photoUrl ? (
              <img
                src={form.photoUrl}
                alt={form.name}
                className="h-14 w-14 rounded-full object-cover border-2 border-[#6DAB72]"
              />
            ) : (
              <div className="h-14 w-14 rounded-full bg-[#1F4D3A] text-white font-display font-bold text-lg flex items-center justify-center border-2 border-[#C9784A]">
                {(form.name || 'F').charAt(0).toUpperCase()}
              </div>
            )}
            <div>
              <p className="text-sm font-bold text-[#1F4D3A]">{form.name}</p>
              <p className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase text-[#8B674A]">
                <UserCheck className="w-3.5 h-3.5 text-[#1F4D3A]" />
                <span>
                  {user.role} account {user.email ? `· ${user.email}` : ''}
                </span>
              </p>
              {user.role !== 'customer' && (
                <p className={`text-[11px] font-semibold mt-0.5 ${user.farmerPhotoVerified ? 'text-[#1F4D3A]' : 'text-[#C9784A]'}`}>
                  {user.farmerPhotoVerified
                    ? '✓ AI Verified Farmer Identity Photo'
                    : 'Compulsory: Upload your real camera photo (Google/website images blocked)'}
                </p>
              )}
            </div>
          </div>
          <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#1F4D3A]/25 bg-white px-3 py-2 text-xs font-semibold text-[#1F4D3A] hover:bg-[#DCE8D5]/50 cursor-pointer">
            <Camera className="w-3.5 h-3.5" />
            <span>{photoVerifying ? 'Verifying with AI...' : 'Update Identity Photo'}</span>
            <input type="file" accept="image/*" onChange={(e) => void handlePhotoUpload(e)} className="hidden" />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block font-semibold text-[#1F4D3A] mb-1">Full Name</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#1F4D3A] mb-1">Contact Phone (for Crop Market)</label>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              placeholder="+91-98..."
              className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block font-semibold text-[#1F4D3A] mb-1">Interface Language</label>
            <select
              value={language}
              onChange={(e) => onChangeLanguage(e.target.value as Language)}
              className="w-full rounded-lg border border-[#133427]/20 px-3 py-2 text-sm"
            >
              <LanguageOptGroups />
            </select>
          </div>
          <div>
            <label className="block font-semibold text-[#1F4D3A] mb-1">State</label>
            <select
              value={form.state}
              onChange={(e) => {
                const st = e.target.value;
                const d = INDIAN_LOCATIONS.find((l) => l.state === st)?.district || '';
                setForm((p) => ({ ...p, state: st, district: d }));
              }}
              className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
            >
              {stateOptions.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-[#1F4D3A] mb-1">District</label>
            <select
              value={form.district}
              onChange={(e) => setForm((p) => ({ ...p, district: e.target.value }))}
              className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
            >
              {districtOptions.map((d) => (
                <option key={d.district} value={d.district}>{d.district}</option>
              ))}
            </select>
          </div>
          {user.role !== 'customer' && (
            <>
              <div>
                <label className="block font-semibold text-[#1F4D3A] mb-1">Land Area</label>
                <input
                  type="number"
                  step="0.5"
                  value={form.landArea}
                  onChange={(e) => setForm((p) => ({ ...p, landArea: Number(e.target.value) }))}
                  className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-[#1F4D3A] mb-1">Soil Type</label>
                <input
                  type="text"
                  value={form.soilType}
                  onChange={(e) => setForm((p) => ({ ...p, soilType: e.target.value }))}
                  className="w-full rounded-lg border border-[#1F4D3A]/20 px-3 py-2 text-sm"
                />
              </div>
            </>
          )}
        </div>
        {saveMsg && <p className="text-xs font-semibold text-[#1F4D3A]">{saveMsg}</p>}
        {errMsg && <p className="text-xs font-semibold text-[#C9784A]">{errMsg}</p>}
        <button
          type="submit"
          className="rounded-lg bg-[#1F4D3A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#163829] cursor-pointer"
        >
          Save Changes
        </button>
      </form>

      {/* Founder & Direct Platform Support Card */}
      <div className="rounded-2xl border border-[#1F4D3A]/15 bg-[#F8F6EF] p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#8B674A]">
            KISAN SETU Founder & Support
          </p>
          <p className="mt-1 font-display text-base font-bold text-[#1F4D3A]">OM Prasad</p>
          <p className="text-xs text-[#27332C]/80">
            Apne Khet Se Bhavishya Tak, AI ka Saath! · Platform Support & FPO Partnerships
          </p>
        </div>
        <a
          href="mailto:o5934492@gmail.com"
          className="inline-flex items-center gap-2 rounded-lg border border-[#1F4D3A]/25 bg-white px-4 py-2 text-xs font-semibold text-[#1F4D3A] hover:bg-[#DCE8D5]/50"
        >
          <Mail className="w-4 h-4" />
          <span>o5934492@gmail.com</span>
        </a>
      </div>

      <div className="rounded-2xl border border-[#C9784A]/35 bg-white p-6 space-y-3">
        <h2 className="font-display text-base font-bold text-[#1F4D3A]">Privacy & Account Deletion</h2>
        <p className="text-xs text-[#27332C]/80">
          Your personal fields, financial ledger, and disease scans are private to your account. Verified Google & Apple accounts can permanently delete their profile and records below.
        </p>
        {!confirmDelete ? (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#C9784A] px-4 py-2 text-xs font-semibold text-[#C9784A] hover:bg-[#C9784A]/10 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete My Account</span>
          </button>
        ) : (
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={async () => {
                setErrMsg(null);
                try {
                  await apiFetch('/api/profile', { method: 'DELETE' });
                  onAccountDeleted();
                } catch (err: any) {
                  setErrMsg(err.message || 'Unable to delete account.');
                  setConfirmDelete(false);
                }
              }}
              className="rounded-lg bg-[#C9784A] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
            >
              Confirm Permanent Deletion
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="text-xs font-semibold text-[#1F4D3A]"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

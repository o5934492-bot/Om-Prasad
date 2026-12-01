import React, { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Award,
  Bookmark,
  Calendar,
  Droplets,
  Video,
  Flag,
  MapPin,
  MessageSquare,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sprout,
  ThumbsUp,
  TrendingUp,
} from 'lucide-react';
import type {
  AppRoute,
  CommunityPost,
  FarmerProfile,
  Language,
  SuccessStory,
} from '../../types/agri';
import { KNOWLEDGE_GUIDES } from '../../data/agriReferenceData';
import { apiFetch } from '../../utils/apiClient';
import { filterSuccessStories, summarizeSuccessMetrics } from '../../utils/agriLogic';
import { SoundtrackPlayer } from '../animations/SoundtrackPlayer';
import { agroSoundtrack } from '../../utils/soundtrack';
import { fetchSuccessStoriesFromFirestore, publishSuccessStoryToFirestore } from '../../lib/firebase';

interface KnowledgeCommunityViewProps {
  mode: 'knowledge' | 'community';
  user: FarmerProfile;
  language?: Language;
  posts: CommunityPost[];
  appointments: any[];
  successStories?: SuccessStory[];
  onAddPost: (post: CommunityPost) => void;
  onUpdatePost: (post: CommunityPost) => void;
  onAddAppointment: (apt: any) => void;
  onAddSuccessStory?: (story: SuccessStory) => void;
  onNavigate?: (route: AppRoute) => void;
}

const FALLBACK_PORTRAIT = '/src/assets/images/farmer_portrait_rajesh_1795518660640.jpg';

export const KnowledgeCommunityView: React.FC<KnowledgeCommunityViewProps> = ({
  mode,
  user,
  language = 'en',
  posts,
  appointments,
  successStories: initialStories = [],
  onAddPost,
  onUpdatePost,
  onAddAppointment,
  onAddSuccessStory,
  onNavigate,
}) => {
  const prefersReduced = useReducedMotion();

  // Knowledge Guides state
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [activeGuideId, setActiveGuideId] = useState(KNOWLEDGE_GUIDES[0].id);
  const [savedGuides, setSavedGuides] = useState<string[]>([]);
  const [readingStepIdx, setReadingStepIdx] = useState(0);

  // Success Stories state
  const [stories, setStories] = useState<SuccessStory[]>(initialStories);
  const [storiesLoading, setStoriesLoading] = useState(false);
  const [selectedCrop, setSelectedCrop] = useState('All');
  const [selectedRegion, setSelectedRegion] = useState('All');
  const [storySearch, setStorySearch] = useState('');
  const [showStoryForm, setShowStoryForm] = useState(false);
  const [storySubmitting, setStorySubmitting] = useState(false);
  const [storyError, setStoryError] = useState<string | null>(null);
  const [storyBanner, setStoryBanner] = useState<string | null>(null);
  const [storyForm, setStoryForm] = useState({
    crop: 'Wheat',
    region: 'North India',
    state: user.state || 'Haryana',
    district: user.district || 'Karnal',
    farmSizeAcres: String(user.landArea || 3),
    title: '',
    quote: '',
    farmingPractice: 'Zero-Till + Soil Health Balance',
    aiToolUsed: 'KISAN SETU Assistant',
    yieldBeforeQtlPerAcre: '18',
    yieldAfterQtlPerAcre: '22.5',
    incomeChangePct: '26',
    waterSavedPct: '20',
  });
  const [aiInsightLoading, setAiInsightLoading] = useState(false);
  const [aiInsightText, setAiInsightText] = useState<string | null>(null);
  const [aiInsightError, setAiInsightError] = useState<string | null>(null);

  // Community state
  const [postForm, setPostForm] = useState({ topic: 'Crop Care', title: '', body: '' });
  const [commentText, setCommentText] = useState<Record<string, string>>({});
  const [apptForm, setApptForm] = useState({
    topic: '',
    preferredDate: new Date().toISOString().slice(0, 10),
    notes: '',
  });
  const [postError, setPostError] = useState<string | null>(null);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [apptError, setApptError] = useState<string | null>(null);

  useEffect(() => {
    if (initialStories.length > 0) {
      setStories((prev) => (prev.length === 0 ? initialStories : prev));
    }
  }, [initialStories]);

  useEffect(() => {
    if (mode !== 'knowledge') return;
    let active = true;
    const loadStories = async () => {
      setStoriesLoading(true);
      try {
        const res = await apiFetch<{ stories: SuccessStory[] }>('/api/success-stories');
        if (active && Array.isArray(res.stories) && res.stories.length > 0) {
          setStories(res.stories);
        }
      } catch {
        // fallback to Firestore or initialStories if available
        try {
          const fbStories = await fetchSuccessStoriesFromFirestore();
          if (active && fbStories.length > 0) {
            setStories(fbStories);
          }
        } catch {
          // keep initialStories
        }
      } finally {
        if (active) setStoriesLoading(false);
      }
    };
    void loadStories();
    return () => {
      active = false;
      agroSoundtrack.pause();
    };
  }, [mode]);

  const allMetrics = useMemo(() => summarizeSuccessMetrics(stories), [stories]);
  const filteredStories = useMemo(
    () =>
      filterSuccessStories(stories, {
        crop: selectedCrop,
        region: selectedRegion,
        search: storySearch,
      }),
    [stories, selectedCrop, selectedRegion, storySearch],
  );
  const filteredMetrics = useMemo(() => summarizeSuccessMetrics(filteredStories), [filteredStories]);

  const handleCreateStory = async (e: React.FormEvent) => {
    e.preventDefault();
    setStoryError(null);
    setStoryBanner(null);
    if (storyForm.title.trim().length < 4 || storyForm.quote.trim().length < 10) {
      setStoryError('Please enter a descriptive headline and your field result quote.');
      return;
    }
    setStorySubmitting(true);
    try {
      const res = await apiFetch<{ item: SuccessStory }>('/api/success-stories', {
        method: 'POST',
        body: JSON.stringify({
          ...storyForm,
          farmSizeAcres: Number(storyForm.farmSizeAcres),
          yieldBeforeQtlPerAcre: Number(storyForm.yieldBeforeQtlPerAcre),
          yieldAfterQtlPerAcre: Number(storyForm.yieldAfterQtlPerAcre),
          incomeChangePct: Number(storyForm.incomeChangePct),
          waterSavedPct: Number(storyForm.waterSavedPct),
        }),
      });
      try {
        await publishSuccessStoryToFirestore(res.item);
      } catch {
        // non-blocking for demo/session mode
      }
      setStories((prev) => [res.item, ...prev]);
      onAddSuccessStory?.(res.item);
      setStoryBanner('Your field success story has been published and added to the Knowledge showcase.');
      setShowStoryForm(false);
      setStoryForm((p) => ({ ...p, title: '', quote: '' }));
    } catch (err: any) {
      setStoryError(err?.message || 'Unable to submit success story.');
    } finally {
      setStorySubmitting(false);
    }
  };

  const handleGenerateInsights = async () => {
    setAiInsightError(null);
    setAiInsightLoading(true);
    try {
      const res = await apiFetch<{ summary: string }>('/api/ai/story-insights', {
        method: 'POST',
        body: JSON.stringify({
          crop: selectedCrop,
          region: selectedRegion,
          language,
          stories: filteredStories,
        }),
      });
      setAiInsightText(res.summary);
    } catch (err: any) {
      setAiInsightError(err?.message || 'Unable to synthesize AI story insights right now.');
    } finally {
      setAiInsightLoading(false);
    }
  };

  if (mode === 'knowledge') {
    const categories = ['All', ...Array.from(new Set(KNOWLEDGE_GUIDES.map((g) => g.category)))];
    const filteredGuides = KNOWLEDGE_GUIDES.filter(
      (g) => selectedCategory === 'All' || g.category === selectedCategory,
    );
    const activeGuide = KNOWLEDGE_GUIDES.find((g) => g.id === activeGuideId) ?? KNOWLEDGE_GUIDES[0];
    const progressPct = Math.round(((readingStepIdx + 1) / activeGuide.steps.length) * 100);

    return (
      <div className="space-y-8">
        {/* Page Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-[#9E7827]">
              Verified Agronomy & Farmer Results
            </p>
            <h1 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold text-[#133427]">
              Knowledge Centre & Farmer Success Stories
            </h1>
            <p className="text-sm text-[#1E2822]/75">
              Real-world yield outcomes across India paired with step-by-step agricultural guides and ambient farm audio.
            </p>
          </div>
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('tutorials')}
              className="inline-flex items-center gap-2 rounded-lg bg-[#133427] px-4 py-2.5 text-xs font-semibold text-[#FAF9F4] hover:bg-[#0C241C] transition-colors cursor-pointer"
            >
              <Video className="w-4 h-4 text-[#E5C77B]" />
              <span>Videos &amp; Tutorials</span>
            </button>
          )}
        </div>

        {/* ================================================================= */}
        {/* SUCCESS STORIES SECTION (Crop & Region Filter + Soundtrack)       */}
        {/* ================================================================= */}
        <section
          aria-labelledby="success-stories-heading"
          className="rounded-3xl border border-[#133427]/15 bg-white p-5 sm:p-7 space-y-6 shadow-xs"
        >
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#133427]/10 pb-5">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-[#9E7827]">
                <Award className="w-3.5 h-3.5" />
                <span>Verified Field Productivity</span>
              </div>
              <h2
                id="success-stories-heading"
                className="mt-1 font-display text-xl sm:text-2xl font-bold text-[#133427]"
              >
                Success Stories Across Indian Farms
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-[#1E2822]/75 max-w-2xl">
                Filter verified farmer outcomes by crop type or region, compare before-and-after yields, and listen to our calm farm soundtrack.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleGenerateInsights}
                disabled={aiInsightLoading || filteredStories.length === 0}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#C89F47]/60 bg-[#FAF9F4] px-3.5 py-2 text-xs font-semibold text-[#133427] hover:bg-[#E5C77B]/20 disabled:opacity-50 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#9E7827]" />
                <span>{aiInsightLoading ? 'Synthesizing...' : 'AI Productivity Takeaways'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowStoryForm((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#133427] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0C241C] cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-[#E5C77B]" />
                <span>{showStoryForm ? 'Close Form' : 'Share Your Story'}</span>
              </button>
            </div>
          </div>

          {/* Synchronized Soundtrack Bar */}
          <SoundtrackPlayer compact />

          {/* Summary KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-2xl border border-[#133427]/12 bg-[#FAF9F4] p-4">
              <p className="text-[11px] font-medium text-[#8B674A]">Matching Verified Stories</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#133427] tabular-nums">
                {filteredMetrics.count}
              </p>
            </div>
            <div className="rounded-2xl border border-[#133427]/12 bg-[#FAF9F4] p-4">
              <p className="text-[11px] font-medium text-[#8B674A]">Avg Yield Uplift</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#133427] tabular-nums">
                +{filteredMetrics.avgYieldGainPct}%
              </p>
            </div>
            <div className="rounded-2xl border border-[#133427]/12 bg-[#FAF9F4] p-4">
              <p className="text-[11px] font-medium text-[#8B674A]">Avg Net Income Gain</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#3E8E63] tabular-nums">
                +{filteredMetrics.avgIncomeChangePct}%
              </p>
            </div>
            <div className="rounded-2xl border border-[#133427]/12 bg-[#FAF9F4] p-4">
              <p className="text-[11px] font-medium text-[#8B674A]">Avg Irrigation Water Saved</p>
              <p className="mt-1 font-mono text-2xl font-bold text-[#9E7827] tabular-nums">
                {filteredMetrics.avgWaterSavedPct}%
              </p>
            </div>
          </div>

          {/* Optional Add Success Story Form */}
          {showStoryForm && (
            <form
              onSubmit={handleCreateStory}
              className="rounded-2xl border border-[#C89F47]/45 bg-[#FAF9F4] p-5 space-y-4 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-base font-bold text-[#133427]">
                  Submit Verified Farm Result ({user.name})
                </h3>
                <span className="text-[11px] text-[#8B674A]">{user.district}, {user.state}</span>
              </div>
              {storyError && (
                <div className="rounded-lg bg-[#C9784A]/15 px-3 py-2 font-semibold text-[#8B4722]">
                  {storyError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold text-[#133427] mb-1">Crop</label>
                  <input
                    type="text"
                    required
                    value={storyForm.crop}
                    onChange={(e) => setStoryForm((p) => ({ ...p, crop: e.target.value }))}
                    className="w-full rounded-lg border border-[#133427]/20 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#133427] mb-1">Region</label>
                  <select
                    value={storyForm.region}
                    onChange={(e) => setStoryForm((p) => ({ ...p, region: e.target.value }))}
                    className="w-full rounded-lg border border-[#133427]/20 bg-white px-3 py-2 text-sm"
                  >
                    <option value="North India">North India</option>
                    <option value="West India">West India</option>
                    <option value="South India">South India</option>
                    <option value="Central India">Central India</option>
                    <option value="East India">East India</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#133427] mb-1">Yield Before (qtl/ac)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.5"
                    required
                    value={storyForm.yieldBeforeQtlPerAcre}
                    onChange={(e) =>
                      setStoryForm((p) => ({ ...p, yieldBeforeQtlPerAcre: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[#133427]/20 bg-white px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#133427] mb-1">Yield After (qtl/ac)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.5"
                    required
                    value={storyForm.yieldAfterQtlPerAcre}
                    onChange={(e) =>
                      setStoryForm((p) => ({ ...p, yieldAfterQtlPerAcre: e.target.value }))
                    }
                    className="w-full rounded-lg border border-[#133427]/20 bg-white px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-[#133427] mb-1">Headline</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Drip fertigation boosted onion bulb size by 30%"
                    value={storyForm.title}
                    onChange={(e) => setStoryForm((p) => ({ ...p, title: e.target.value }))}
                    className="w-full rounded-lg border border-[#133427]/20 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block font-semibold text-[#133427] mb-1">Income +%</label>
                    <input
                      type="number"
                      value={storyForm.incomeChangePct}
                      onChange={(e) =>
                        setStoryForm((p) => ({ ...p, incomeChangePct: e.target.value }))
                      }
                      className="w-full rounded-lg border border-[#133427]/20 bg-white px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[#133427] mb-1">Water -%</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={storyForm.waterSavedPct}
                      onChange={(e) =>
                        setStoryForm((p) => ({ ...p, waterSavedPct: e.target.value }))
                      }
                      className="w-full rounded-lg border border-[#133427]/20 bg-white px-3 py-2 text-sm font-mono"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#133427] mb-1">Farmer Quote & Key Practice</label>
                <textarea
                  rows={2}
                  required
                  placeholder="Explain what practice or KISAN SETU tool improved your yield or reduced cost..."
                  value={storyForm.quote}
                  onChange={(e) => setStoryForm((p) => ({ ...p, quote: e.target.value }))}
                  className="w-full rounded-lg border border-[#133427]/20 bg-white px-3 py-2 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={storySubmitting}
                className="rounded-lg bg-[#133427] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0C241C] disabled:opacity-55 cursor-pointer"
              >
                {storySubmitting ? 'Publishing...' : 'Publish Success Story'}
              </button>
            </form>
          )}

          {storyBanner && (
            <div className="rounded-xl border border-[#3E8E63] bg-[#DCE8D5]/60 px-4 py-2.5 text-xs font-semibold text-[#133427]">
              {storyBanner}
            </div>
          )}

          {aiInsightError && (
            <div className="rounded-xl border border-[#C9784A]/40 bg-[#C9784A]/10 px-4 py-2.5 text-xs font-medium text-[#8B4722]">
              {aiInsightError}
            </div>
          )}

          {aiInsightText && (
            <div className="rounded-2xl border border-[#C89F47]/45 bg-[#0C241C] text-[#FAF9F4] p-4 sm:p-5 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-bold text-[#E5C77B]">
                  <Sparkles className="w-4 h-4" />
                  <span>KISAN SETU Productivity Synthesis ({selectedCrop} · {selectedRegion})</span>
                </div>
                <button
                  type="button"
                  onClick={() => setAiInsightText(null)}
                  className="text-[#FAF9F4]/70 hover:text-white cursor-pointer"
                >
                  Close
                </button>
              </div>
              <p className="whitespace-pre-line leading-relaxed text-[#FAF9F4]/90">{aiInsightText}</p>
            </div>
          )}

          {/* Filter Bar: Crop Type + Region/State + Search */}
          <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-[#133427]/12 bg-[#FAF9F4] p-4 text-xs">
            <div className="flex-1 min-w-[160px]">
              <label htmlFor="story-crop-filter" className="block font-semibold text-[#133427] mb-1">
                Filter by Crop Type
              </label>
              <select
                id="story-crop-filter"
                value={selectedCrop}
                onChange={(e) => setSelectedCrop(e.target.value)}
                className="w-full rounded-lg border border-[#133427]/20 bg-white px-3 py-2 text-xs font-semibold text-[#133427]"
              >
                <option value="All">All Crops ({allMetrics.uniqueCrops.length})</option>
                {allMetrics.uniqueCrops.map((cropName) => (
                  <option key={cropName} value={cropName}>
                    {cropName}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex-1 min-w-[160px]">
              <label htmlFor="story-region-filter" className="block font-semibold text-[#133427] mb-1">
                Filter by Region / Zone
              </label>
              <select
                id="story-region-filter"
                value={selectedRegion}
                onChange={(e) => setSelectedRegion(e.target.value)}
                className="w-full rounded-lg border border-[#133427]/20 bg-white px-3 py-2 text-xs font-semibold text-[#133427]"
              >
                <option value="All">All Regions ({allMetrics.uniqueRegions.length})</option>
                {allMetrics.uniqueRegions.map((reg) => (
                  <option key={reg} value={reg}>
                    {reg}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex-1 min-w-[200px]">
              <label htmlFor="story-search-input" className="block font-semibold text-[#133427] mb-1">
                Search Farmer, District or Practice
              </label>
              <input
                id="story-search-input"
                type="text"
                value={storySearch}
                onChange={(e) => setStorySearch(e.target.value)}
                placeholder="e.g. Karnal, Zero-Till, Cotton..."
                className="w-full rounded-lg border border-[#133427]/20 bg-white px-3 py-2 text-xs"
              />
            </div>

            {(selectedCrop !== 'All' || selectedRegion !== 'All' || storySearch) && (
              <button
                type="button"
                onClick={() => {
                  setSelectedCrop('All');
                  setSelectedRegion('All');
                  setStorySearch('');
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#133427]/20 bg-white px-3 py-2 text-xs font-semibold text-[#133427] hover:bg-[#DCE8D5]/50 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            )}
          </div>

          {/* Animated Success Story Cards */}
          {storiesLoading && stories.length === 0 ? (
            <p className="text-xs text-[#8B674A] py-6 text-center">Loading verified farmer success stories...</p>
          ) : filteredStories.length === 0 ? (
            <div className="rounded-2xl border border-[#133427]/12 bg-[#FAF9F4] p-8 text-center space-y-2">
              <p className="font-display text-base font-bold text-[#133427]">
                No success stories match &ldquo;{selectedCrop}&rdquo; in &ldquo;{selectedRegion}&rdquo;.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCrop('All');
                  setSelectedRegion('All');
                  setStorySearch('');
                }}
                className="rounded-lg bg-[#133427] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                Show All Stories
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredStories.map((story, idx) => {
                const maxYield = Math.max(story.yieldAfterQtlPerAcre, story.yieldBeforeQtlPerAcre, 1);
                const beforeWidthPct = Math.round((story.yieldBeforeQtlPerAcre / maxYield) * 100);
                const yieldJumpPct = Math.round(
                  ((story.yieldAfterQtlPerAcre - story.yieldBeforeQtlPerAcre) /
                    Math.max(0.1, story.yieldBeforeQtlPerAcre)) *
                    100,
                );

                return (
                  <motion.article
                    key={story.id}
                    initial={prefersReduced ? false : { opacity: 0, y: 18 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, amount: 0.15 }}
                    transition={{ duration: 0.4, delay: Math.min(idx * 0.06, 0.25) }}
                    className="rounded-2xl border border-[#133427]/15 bg-[#FAF9F4] p-5 flex flex-col justify-between gap-4 hover:border-[#C89F47] transition-colors"
                  >
                    <div className="space-y-3">
                      {/* Farmer Profile Row */}
                      <div className="flex items-center gap-3">
                        <img
                          src={story.farmerPhotoUrl || FALLBACK_PORTRAIT}
                          alt={`${story.farmerName} — Verified Farmer`}
                          referrerPolicy="no-referrer"
                          onError={(e) => {
                            if (e.currentTarget.src !== window.location.origin + FALLBACK_PORTRAIT) {
                              e.currentTarget.src = FALLBACK_PORTRAIT;
                            }
                          }}
                          className="h-12 w-12 rounded-full object-cover border-2 border-[#C89F47] shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="text-sm font-bold text-[#133427] truncate">{story.farmerName}</p>
                            <ShieldCheck className="w-3.5 h-3.5 text-[#3E8E63] shrink-0" />
                          </div>
                          <p className="flex items-center gap-1 text-[11px] text-[#8B674A] truncate">
                            <MapPin className="w-3 h-3 shrink-0" />
                            <span>
                              {story.district}, {story.state} · {story.region}
                            </span>
                          </p>
                        </div>
                      </div>

                      {/* Crop & AI Tool Line */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-y border-[#133427]/10 py-2 text-[11px]">
                        <span className="inline-flex items-center gap-1 font-bold text-[#133427]">
                          <Sprout className="w-3.5 h-3.5 text-[#3E8E63]" />
                          {story.crop} ({story.farmSizeAcres} acres)
                        </span>
                        <span className="font-mono text-[#9E7827] font-semibold">{story.year}</span>
                      </div>

                      {/* Title & Quote */}
                      <div>
                        <h3 className="font-display text-base font-bold text-[#133427] leading-snug">
                          {story.title}
                        </h3>
                        <p className="mt-2 text-xs text-[#1E2822]/80 italic leading-relaxed">
                          &ldquo;{story.quote}&rdquo;
                        </p>
                      </div>

                      {/* Animated Before vs After Yield Comparison Bar */}
                      <div className="rounded-xl border border-[#133427]/10 bg-white p-3 space-y-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#133427]">Yield Progress (qtl/acre)</span>
                          <span className="font-mono font-bold text-[#3E8E63] tabular-nums">
                            +{yieldJumpPct}%
                          </span>
                        </div>
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] text-[#8B674A]">
                            <span>Before: {story.yieldBeforeQtlPerAcre} qtl/ac</span>
                            <span className="font-bold text-[#133427] font-mono tabular-nums">
                              After: {story.yieldAfterQtlPerAcre} qtl/ac
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-[#DCE8D5]/70 overflow-hidden">
                            <motion.div
                              initial={prefersReduced ? false : { width: `${beforeWidthPct}%` }}
                              whileInView={{ width: '100%' }}
                              viewport={{ once: true }}
                              transition={{ duration: 0.9, ease: 'easeOut' }}
                              className="h-full rounded-full bg-gradient-to-r from-[#133427] via-[#3E8E63] to-[#C89F47]"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-1 text-[11px]">
                          <div className="flex items-center gap-1 font-mono font-semibold text-[#133427] tabular-nums">
                            <TrendingUp className="w-3.5 h-3.5 text-[#3E8E63]" />
                            <span>+{story.incomeChangePct}% Income</span>
                          </div>
                          <div className="flex items-center gap-1 font-mono font-semibold text-[#9E7827] tabular-nums">
                            <Droplets className="w-3.5 h-3.5 text-[#3E8E63]" />
                            <span>-{story.waterSavedPct}% Water</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Attribution Footer */}
                    <div className="pt-2 border-t border-[#133427]/10 text-[11px] space-y-0.5">
                      <p className="font-semibold text-[#133427] truncate">
                        Practice: {story.farmingPractice}
                      </p>
                      <p className="text-[#8B674A] truncate">
                        Tool: {story.aiToolUsed} · {story.verifiedSource}
                      </p>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          )}
        </section>

        {/* ================================================================= */}
        {/* FIELD GUIDES & AI INTEGRITY OVERVIEW                              */}
        {/* ================================================================= */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-xl font-bold text-[#133427]">
              Practical Field Tutorials & Guides
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-[#133427] text-white'
                      : 'bg-white border border-[#133427]/15 text-[#133427]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 space-y-3">
              {filteredGuides.map((guide) => (
                <button
                  key={guide.id}
                  type="button"
                  onClick={() => {
                    setActiveGuideId(guide.id);
                    setReadingStepIdx(0);
                  }}
                  className={`w-full text-left rounded-2xl border overflow-hidden transition-colors cursor-pointer ${
                    activeGuideId === guide.id
                      ? 'border-[#C89F47] bg-[#DCE8D5]/35'
                      : 'border-[#133427]/15 bg-white hover:border-[#3E8E63]'
                  }`}
                >
                  <img
                    src={guide.imageUrl}
                    alt={guide.title}
                    referrerPolicy="no-referrer"
                    className="h-32 w-full object-cover"
                  />
                  <div className="p-4">
                    <p className="text-[11px] font-medium text-[#8B674A]">
                      {guide.category} · {guide.readTime}
                    </p>
                    <h3 className="mt-1 font-display text-base font-bold text-[#133427]">{guide.title}</h3>
                  </div>
                </button>
              ))}
            </div>

            <div className="lg:col-span-7 rounded-2xl border border-[#133427]/15 bg-white p-6 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-[#8B674A]">
                    {activeGuide.category} · {activeGuide.readTime}
                  </p>
                  <h3 className="mt-1 font-display text-xl font-bold text-[#133427]">{activeGuide.title}</h3>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setSavedGuides((prev) =>
                      prev.includes(activeGuide.id)
                        ? prev.filter((id) => id !== activeGuide.id)
                        : [...prev, activeGuide.id],
                    )
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                    savedGuides.includes(activeGuide.id)
                      ? 'border-[#133427] bg-[#133427] text-white'
                      : 'border-[#133427]/20 text-[#133427]'
                  }`}
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>{savedGuides.includes(activeGuide.id) ? 'Saved' : 'Save'}</span>
                </button>
              </div>

              <div>
                <div className="flex justify-between text-[11px] text-[#8B674A] mb-1">
                  <span>Reading Progress</span>
                  <span className="font-mono tabular-nums">{progressPct}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[#DCE8D5]">
                  <div
                    className="h-full rounded-full bg-[#133427] transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              <p className="text-sm text-[#1E2822]/85 leading-relaxed">{activeGuide.summary}</p>

              <div className="space-y-2.5">
                {activeGuide.steps.map((step, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setReadingStepIdx(idx)}
                    className={`w-full text-left rounded-xl border p-3.5 text-xs sm:text-sm transition-colors cursor-pointer ${
                      idx <= readingStepIdx
                        ? 'border-[#3E8E63] bg-[#FAF9F4]'
                        : 'border-[#133427]/10 bg-white'
                    }`}
                  >
                    <span className="font-mono font-bold text-[#133427] mr-2">0{idx + 1}.</span>
                    <span className="text-[#1E2822]/85">{step}</span>
                  </button>
                ))}
              </div>

              {activeGuide.faqs.map((faq) => (
                <div key={faq.q} className="rounded-xl bg-[#DCE8D5]/45 p-4 text-xs">
                  <p className="font-bold text-[#133427]">{faq.q}</p>
                  <p className="mt-1 text-[#1E2822]/85 leading-relaxed">{faq.a}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-[#133427]">Farmer Community & Expert Support</h1>
        <p className="text-sm text-[#1E2822]/75">
          Share field observations, discuss practices, and request appointments with verified agronomists.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-5">
          {/* New Post Form */}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!postForm.title.trim() || !postForm.body.trim()) {
                setPostError('Please provide both a title and observation details.');
                return;
              }
              setPostError(null);
              try {
                const res = await apiFetch<{ item: CommunityPost }>('/api/community', {
                  method: 'POST',
                  body: JSON.stringify(postForm),
                });
                onAddPost(res.item);
                setPostForm({ topic: 'Crop Care', title: '', body: '' });
              } catch (err: any) {
                setPostError(err.message || 'Unable to publish community post.');
              }
            }}
            className="rounded-2xl border border-[#133427]/15 bg-white p-5 space-y-3 text-xs"
          >
            <h2 className="font-display text-base font-bold text-[#133427]">Ask a Question or Share Experience</h2>
            {postError && <p className="text-xs font-medium text-[#C9784A]">{postError}</p>}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={postForm.topic}
                onChange={(e) => setPostForm((p) => ({ ...p, topic: e.target.value }))}
                className="rounded-lg border border-[#133427]/20 px-3 py-2 text-sm"
              >
                <option value="Crop Care">Crop Care</option>
                <option value="Soil Health">Soil Health</option>
                <option value="Irrigation">Irrigation</option>
                <option value="Pest Control">Pest Control</option>
              </select>
              <input
                type="text"
                required
                placeholder="Post title..."
                value={postForm.title}
                onChange={(e) => setPostForm((p) => ({ ...p, title: e.target.value }))}
                className="sm:col-span-2 rounded-lg border border-[#133427]/20 px-3 py-2 text-sm"
              />
            </div>
            <textarea
              rows={2}
              required
              placeholder="Describe your crop stage, weather, or observation..."
              value={postForm.body}
              onChange={(e) => setPostForm((p) => ({ ...p, body: e.target.value }))}
              className="w-full rounded-lg border border-[#133427]/20 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#133427] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0C241C] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Post to Community</span>
            </button>
          </form>

          {feedError && (
            <div className="rounded-xl border border-[#C9784A]/40 bg-[#C9784A]/10 px-4 py-3 text-xs font-medium text-[#8B4722]">
              {feedError}
            </div>
          )}

          {/* Feed */}
          {posts.map((post) => (
            <div key={post.id} className="rounded-2xl border border-[#133427]/15 bg-white p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-[#8B674A]">
                    {post.topic} · {post.authorName}{' '}
                    {post.authorRole === 'verified-expert' ? '· Verified Expert' : '· Farmer'}
                  </p>
                  <h3 className="mt-1 font-display text-base font-bold text-[#133427]">{post.title}</h3>
                </div>
                <button
                  type="button"
                  title="Report misinformation"
                  onClick={async () => {
                    setFeedError(null);
                    try {
                      await apiFetch(`/api/community/${post.id}/report`, { method: 'POST' });
                      onUpdatePost({ ...post, reported: true });
                    } catch (err: any) {
                      setFeedError(err.message || 'Unable to report post.');
                    }
                  }}
                  className="text-[#1E2822]/50 hover:text-[#C9784A] cursor-pointer"
                >
                  <Flag className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm text-[#1E2822]/85 leading-relaxed">{post.body}</p>

              <div className="flex items-center gap-4 pt-2 border-t border-[#133427]/10 text-xs">
                <button
                  type="button"
                  onClick={async () => {
                    setFeedError(null);
                    try {
                      const res = await apiFetch<{ item: CommunityPost }>(`/api/community/${post.id}/like`, {
                        method: 'POST',
                      });
                      onUpdatePost(res.item);
                    } catch (err: any) {
                      setFeedError(err.message || 'Unable to record helpful vote.');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 font-semibold text-[#133427] hover:text-[#3E8E63] cursor-pointer"
                >
                  <ThumbsUp className="w-3.5 h-3.5" />
                  <span className="font-mono tabular-nums">{post.likes} Helpful</span>
                </button>
                <span className="inline-flex items-center gap-1 text-[#8B674A]">
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>{post.comments.length} Replies</span>
                </span>
                {post.reported && <span className="text-[#C9784A]">Flagged for moderator review</span>}
              </div>

              {post.comments.length > 0 && (
                <div className="space-y-2 rounded-xl bg-[#FAF9F4] p-3 text-xs">
                  {post.comments.map((c) => (
                    <div key={c.id}>
                      <span className="font-semibold text-[#133427]">{c.authorName}: </span>
                      <span className="text-[#1E2822]/85">{c.text}</span>
                    </div>
                  ))}
                </div>
              )}

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const text = (commentText[post.id] || '').trim();
                  if (!text) return;
                  setFeedError(null);
                  try {
                    const res = await apiFetch<{ item: CommunityPost }>(`/api/community/${post.id}/comment`, {
                      method: 'POST',
                      body: JSON.stringify({ text }),
                    });
                    onUpdatePost(res.item);
                    setCommentText((p) => ({ ...p, [post.id]: '' }));
                  } catch (err: any) {
                    setFeedError(err.message || 'Unable to submit reply.');
                  }
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={commentText[post.id] || ''}
                  onChange={(e) => setCommentText((p) => ({ ...p, [post.id]: e.target.value }))}
                  placeholder="Write a helpful reply..."
                  className="flex-1 rounded-lg border border-[#133427]/20 px-3 py-1.5 text-xs"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-[#DCE8D5] px-3 py-1.5 text-xs font-semibold text-[#133427] hover:bg-[#3E8E63]/30 cursor-pointer"
                >
                  Reply
                </button>
              </form>
            </div>
          ))}
        </div>

        {/* Expert Appointment Request */}
        <div className="lg:col-span-4 space-y-4">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!apptForm.topic.trim()) {
                setApptError('Please enter a consultation topic.');
                return;
              }
              setApptError(null);
              try {
                const res = await apiFetch<{ item: any }>('/api/experts/appointment', {
                  method: 'POST',
                  body: JSON.stringify(apptForm),
                });
                onAddAppointment(res.item);
                setApptForm({ topic: '', preferredDate: new Date().toISOString().slice(0, 10), notes: '' });
              } catch (err: any) {
                setApptError(err.message || 'Unable to submit appointment request.');
              }
            }}
            className="rounded-2xl border border-[#133427]/15 bg-white p-5 space-y-3 text-xs"
          >
            <div className="flex items-center gap-2 text-[#133427]">
              <Calendar className="w-4 h-4 text-[#C89F47]" />
              <h2 className="font-display text-base font-bold">Request Verified Expert Review</h2>
            </div>
            {apptError && <p className="text-xs font-medium text-[#C9784A]">{apptError}</p>}
            <p className="text-[#1E2822]/75">
              Need an agronomist check on persistent disease or soil salinity? Log a consultation request.
            </p>
            <input
              type="text"
              required
              placeholder="Topic (e.g. Wheat yellow rust check)"
              value={apptForm.topic}
              onChange={(e) => setApptForm((p) => ({ ...p, topic: e.target.value }))}
              className="w-full rounded-lg border border-[#133427]/20 px-3 py-2 text-sm"
            />
            <input
              type="date"
              value={apptForm.preferredDate}
              onChange={(e) => setApptForm((p) => ({ ...p, preferredDate: e.target.value }))}
              className="w-full rounded-lg border border-[#133427]/20 px-3 py-2 text-sm"
            />
            <textarea
              rows={2}
              placeholder="Additional notes..."
              value={apptForm.notes}
              onChange={(e) => setApptForm((p) => ({ ...p, notes: e.target.value }))}
              className="w-full rounded-lg border border-[#133427]/20 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="w-full rounded-lg bg-[#133427] py-2.5 text-xs font-semibold text-white hover:bg-[#0C241C] cursor-pointer"
            >
              Submit Appointment Request
            </button>
          </form>

          {appointments.length > 0 && (
            <div className="rounded-2xl border border-[#133427]/15 bg-white p-5">
              <h3 className="font-display text-sm font-bold text-[#133427]">Your Expert Requests</h3>
              <div className="mt-2 space-y-2 text-xs">
                {appointments.map((a) => (
                  <div key={a.id} className="rounded-lg bg-[#FAF9F4] p-2.5">
                    <p className="font-semibold text-[#133427]">{a.topic}</p>
                    <p className="text-[#8B674A]">
                      {a.preferredDate} · {a.status}
                    </p>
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

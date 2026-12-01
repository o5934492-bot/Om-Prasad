import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  CheckSquare,
  Pause,
  Play,
  RotateCcw,
  Search,
  SkipBack,
  SkipForward,
  Square,
  Subtitles,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AppRoute, Language, VideoTutorial } from '../../types/agri';
import { AGRITECH_VIDEO_TUTORIALS } from '../../data/agriReferenceData';
import { getLanguageBcp47 } from '../../data/translations';

interface VideosTutorialsViewProps {
  language: Language;
  onNavigate: (route: AppRoute) => void;
}

const BOOKMARK_STORAGE_KEY = 'kisansetu_saved_tutorials';
const CHECKLIST_STORAGE_KEY = 'kisansetu_tutorial_checks';

function readStoredIds(key: string, legacyKey?: string): string[] {
  try {
    const raw = localStorage.getItem(key) || (legacyKey ? localStorage.getItem(legacyKey) : null);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const VideosTutorialsView: React.FC<VideosTutorialsViewProps> = ({
  language,
  onNavigate,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeId, setActiveId] = useState<string>(AGRITECH_VIDEO_TUTORIALS[0].id);
  const [chapterIdx, setChapterIdx] = useState<number>(0);
  const [chapterElapsed, setChapterElapsed] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<1 | 1.25 | 1.5>(1);
  const [showCaptions, setShowCaptions] = useState<boolean>(true);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(true);
  const [imageError, setImageError] = useState<boolean>(false);
  const [bookmarks, setBookmarks] = useState<string[]>(() =>
    readStoredIds(BOOKMARK_STORAGE_KEY, 'agosmart_saved_tutorials'),
  );
  const [checkedSteps, setCheckedSteps] = useState<string[]>(() =>
    readStoredIds(CHECKLIST_STORAGE_KEY, 'agosmart_tutorial_checks'),
  );

  const spokenKeyRef = useRef<string>('');

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(AGRITECH_VIDEO_TUTORIALS.map((t) => t.category)))],
    [],
  );

  const filteredTutorials = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return AGRITECH_VIDEO_TUTORIALS.filter((tut) => {
      if (selectedCategory !== 'All' && tut.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        tut.title.toLowerCase().includes(q) ||
        tut.summary.toLowerCase().includes(q) ||
        tut.category.toLowerCase().includes(q)
      );
    });
  }, [selectedCategory, searchQuery]);

  const activeTutorial: VideoTutorial =
    AGRITECH_VIDEO_TUTORIALS.find((t) => t.id === activeId) ?? AGRITECH_VIDEO_TUTORIALS[0];
  const activeChapter = activeTutorial.chapters[chapterIdx] ?? activeTutorial.chapters[0];

  const totalDurationSec = activeTutorial.chapters.reduce((sum, ch) => sum + ch.durationSec, 0);
  const completedBeforeSec = activeTutorial.chapters
    .slice(0, chapterIdx)
    .reduce((sum, ch) => sum + ch.durationSec, 0);
  const overallProgressPct = totalDurationSec
    ? Math.min(100, Math.round(((completedBeforeSec + chapterElapsed) / totalDurationSec) * 100))
    : 0;

  useEffect(() => {
    setImageError(false);
  }, [activeChapter.imageUrl]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (!isPlaying) {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      spokenKeyRef.current = '';
      return;
    }

    const speakKey = `${activeTutorial.id}:${chapterIdx}`;
    if (
      voiceEnabled &&
      spokenKeyRef.current !== speakKey &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window
    ) {
      spokenKeyRef.current = speakKey;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(activeChapter.narration);
      utter.lang = getLanguageBcp47(language);
      utter.rate = speed;
      window.speechSynthesis.speak(utter);
    }

    const intervalMs = Math.round(1000 / speed);
    const timer = window.setInterval(() => {
      setChapterElapsed((prev) => {
        if (prev + 1 < activeChapter.durationSec) {
          return prev + 1;
        }
        if (chapterIdx + 1 < activeTutorial.chapters.length) {
          setChapterIdx((idx) => idx + 1);
          return 0;
        }
        setIsPlaying(false);
        return activeChapter.durationSec;
      });
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [isPlaying, activeTutorial, activeChapter, chapterIdx, speed, voiceEnabled, language]);

  const selectTutorial = (tut: VideoTutorial, autoStart = false) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    spokenKeyRef.current = '';
    setActiveId(tut.id);
    setChapterIdx(0);
    setChapterElapsed(0);
    setIsPlaying(autoStart);
  };

  const selectChapter = (idx: number) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    spokenKeyRef.current = '';
    setChapterIdx(idx);
    setChapterElapsed(0);
  };

  const toggleBookmark = (id: string) => {
    setBookmarks((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem(BOOKMARK_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const toggleStep = (stepKey: string) => {
    setCheckedSteps((prev) => {
      const next = prev.includes(stepKey) ? prev.filter((x) => x !== stepKey) : [...prev, stepKey];
      try {
        localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const isBookmarked = bookmarks.includes(activeTutorial.id);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#8B674A]">
            Practical Farm Guides · Audio Narration &amp; Step Checklists
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#133427]">
            Knowledgeable Videos &amp; Tutorials
          </h1>
          <p className="mt-1 text-sm text-[#1E2822]/75 max-w-2xl">
            Watch guided chapter walkthroughs for Wi-Fi Motor Pump setup, AI Land Adviser scanning, drip conservation, nursery IPM, and anti-scam direct market selling.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('motor-pump')}
          className="inline-flex items-center gap-2 rounded-lg bg-[#133427] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-[#0C241C] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>Open Wi-Fi Motor Pump</span>
          <ArrowRight className="w-4 h-4 text-[#E5C77B]" aria-hidden="true" />
        </button>
      </div>

      {/* Category Filter + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#133427]/12 pb-4">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#DCE8D5]/45">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                selectedCategory === cat
                  ? 'bg-white text-[#133427] shadow-xs'
                  : 'text-[#1E2822]/75 hover:text-[#133427]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            className="w-4 h-4 text-[#8B674A] absolute left-3 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search video tutorials"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tutorials..."
            className="w-full rounded-lg border border-[#133427]/20 bg-white pl-9 pr-3 py-2 text-xs text-[#133427] focus:border-[#133427] focus:outline-none"
          />
        </div>
      </div>

      {/* Active Interactive Video Player + Chapter & Checklist Column */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Video Player Viewport */}
        <div className="lg:col-span-8 rounded-2xl border border-[#133427]/15 bg-white overflow-hidden">
          <div className="relative aspect-video bg-[#0C241C]">
            {!imageError ? (
              <img
                src={activeChapter.imageUrl}
                alt={`${activeTutorial.title} - ${activeChapter.title}`}
                referrerPolicy="no-referrer"
                onError={() => setImageError(true)}
                className={`h-full w-full object-cover transition-transform duration-700 ${
                  isPlaying ? 'scale-[1.03]' : 'scale-100'
                }`}
              />
            ) : (
              <div className="h-full w-full flex flex-col items-center justify-center bg-gradient-to-br from-[#0C241C] to-[#1F4D3A] text-[#FAF9F4] p-6 text-center">
                <Video className="w-10 h-10 text-[#E5C77B] mb-2" aria-hidden="true" />
                <p className="font-display text-base font-bold">{activeChapter.title}</p>
              </div>
            )}

            {/* Contrast Scrim */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-black/35" />

            {/* Top Chapter Info Overlay */}
            <div className="absolute top-3 left-4 right-4 flex items-center justify-between gap-3 text-xs text-[#FAF9F4]">
              <div className="truncate font-medium">
                <span>{activeTutorial.category}</span>
                <span aria-hidden="true"> · </span>
                <span>
                  Chapter {chapterIdx + 1} of {activeTutorial.chapters.length}
                </span>
                <span aria-hidden="true"> · </span>
                <span className="font-mono tabular-nums">{activeTutorial.durationLabel}</span>
              </div>
              <button
                type="button"
                onClick={() => toggleBookmark(activeTutorial.id)}
                aria-label={isBookmarked ? 'Remove tutorial bookmark' : 'Bookmark tutorial'}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                  isBookmarked
                    ? 'border-[#E5C77B] bg-[#E5C77B] text-[#0C241C]'
                    : 'border-white/30 bg-black/40 text-white hover:bg-black/60'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>{isBookmarked ? 'Saved' : 'Save'}</span>
              </button>
            </div>

            {/* Center Play Button Overlay when Paused */}
            {!isPlaying && (
              <button
                type="button"
                onClick={() => setIsPlaying(true)}
                aria-label={`Play ${activeTutorial.title}`}
                className="absolute inset-0 m-auto h-16 w-16 rounded-full border border-[#E5C77B]/70 bg-[#0C241C]/85 text-[#E5C77B] flex items-center justify-center hover:scale-105 transition-transform cursor-pointer"
              >
                <Play className="w-7 h-7 ml-0.5" />
              </button>
            )}

            {/* Captions & Action Footer inside Frame */}
            <div className="absolute bottom-3 left-4 right-4 space-y-2">
              {showCaptions && (
                <div className="rounded-lg bg-black/75 border border-white/15 px-3.5 py-2 text-xs sm:text-sm text-[#FAF9F4]">
                  <p className="font-semibold text-[#E5C77B] text-[11px]">{activeChapter.title}</p>
                  <p className="mt-0.5 leading-snug">{activeChapter.caption}</p>
                </div>
              )}

              {/* Scrubber Bar */}
              <div className="h-1.5 w-full rounded-full bg-white/25 overflow-hidden">
                <div
                  className="h-full bg-[#E5C77B] transition-all duration-300"
                  style={{ width: `${overallProgressPct}%` }}
                />
              </div>
            </div>
          </div>

          {/* Transport Controls Bar */}
          <div className="px-4 py-3 border-b border-[#133427]/10 bg-[#FAF9F4] flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => selectChapter(Math.max(0, chapterIdx - 1))}
                disabled={chapterIdx === 0}
                aria-label="Previous chapter"
                className="rounded-lg border border-[#133427]/20 bg-white p-2 text-[#133427] disabled:opacity-40 hover:bg-[#DCE8D5]/50 cursor-pointer"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#133427] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0C241C] cursor-pointer whitespace-nowrap"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>{isPlaying ? 'Pause' : 'Play Tutorial'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  selectChapter(Math.min(activeTutorial.chapters.length - 1, chapterIdx + 1))
                }
                disabled={chapterIdx >= activeTutorial.chapters.length - 1}
                aria-label="Next chapter"
                className="rounded-lg border border-[#133427]/20 bg-white p-2 text-[#133427] disabled:opacity-40 hover:bg-[#DCE8D5]/50 cursor-pointer"
              >
                <SkipForward className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => selectChapter(0)}
                aria-label="Restart tutorial"
                className="rounded-lg border border-[#133427]/20 bg-white p-2 text-[#133427] hover:bg-[#DCE8D5]/50 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <span className="ml-1 font-mono text-xs text-[#8B674A] tabular-nums">
                {chapterElapsed}s / {activeChapter.durationSec}s
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setSpeed((s) => (s === 1 ? 1.25 : s === 1.25 ? 1.5 : 1))
                }
                className="rounded-lg border border-[#133427]/20 bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-[#133427] hover:bg-[#DCE8D5]/50 cursor-pointer"
              >
                {speed}x
              </button>
              <button
                type="button"
                onClick={() => setShowCaptions((c) => !c)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                  showCaptions
                    ? 'border-[#133427] bg-[#133427] text-white'
                    : 'border-[#133427]/20 bg-white text-[#133427]'
                }`}
              >
                <Subtitles className="w-3.5 h-3.5" />
                <span>CC</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (voiceEnabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
                    window.speechSynthesis.cancel();
                  }
                  setVoiceEnabled((v) => !v);
                }}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                  voiceEnabled
                    ? 'border-[#133427] bg-[#DCE8D5] text-[#133427]'
                    : 'border-[#133427]/20 bg-white text-[#1E2822]/75'
                }`}
              >
                {voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                <span>{voiceEnabled ? 'Narration On' : 'Muted'}</span>
              </button>
            </div>
          </div>

          {/* Tutorial Description & Chapter Timeline */}
          <div className="p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-bold text-[#133427]">
                  {activeTutorial.title}
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-[#1E2822]/80">
                  {activeTutorial.summary}
                </p>
              </div>
              {activeTutorial.recommendedRoute && (
                <button
                  type="button"
                  onClick={() => onNavigate(activeTutorial.recommendedRoute!)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#133427]/25 bg-[#FAF9F4] px-3.5 py-2 text-xs font-semibold text-[#133427] hover:bg-[#DCE8D5]/60 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Open Linked Tool</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="pt-3 border-t border-[#133427]/10">
              <p className="text-xs font-semibold text-[#8B674A] mb-2">
                Tutorial Chapters &amp; Key Action
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {activeTutorial.chapters.map((ch, idx) => {
                  const selected = idx === chapterIdx;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => selectChapter(idx)}
                      className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#133427] bg-[#133427] text-white'
                          : 'border-[#133427]/15 bg-[#FAF9F4] text-[#133427] hover:bg-[#DCE8D5]/45'
                      }`}
                    >
                      <p className="text-xs font-bold leading-snug">{ch.title}</p>
                      <p
                        className={`mt-1 text-[11px] ${
                          selected ? 'text-[#E5C77B]' : 'text-[#8B674A]'
                        }`}
                      >
                        {ch.keyAction}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Right Side Panel: Step-by-Step Practical Checklist + Transcript */}
        <div className="lg:col-span-4 space-y-5">
          <div className="rounded-2xl border border-[#133427]/15 bg-white p-5 space-y-3">
            <h3 className="font-display text-base font-bold text-[#133427]">
              Field Action Checklist
            </h3>
            <p className="text-xs text-[#1E2822]/75">
              Mark off each practical step as you apply this tutorial on your farm.
            </p>
            <ul className="space-y-2.5 pt-1">
              {activeTutorial.stepsChecklist.map((step, i) => {
                const key = `${activeTutorial.id}:${i}`;
                const done = checkedSteps.includes(key);
                return (
                  <li key={key}>
                    <button
                      type="button"
                      onClick={() => toggleStep(key)}
                      className={`w-full flex items-start gap-2.5 rounded-xl border p-3 text-left text-xs transition-colors cursor-pointer ${
                        done
                          ? 'border-[#3E8E63]/40 bg-[#DCE8D5]/40 text-[#133427]'
                          : 'border-[#133427]/12 bg-[#FAF9F4]/70 text-[#1E2822]'
                      }`}
                    >
                      {done ? (
                        <CheckSquare className="w-4 h-4 text-[#133427] shrink-0 mt-0.5" />
                      ) : (
                        <Square className="w-4 h-4 text-[#8B674A] shrink-0 mt-0.5" />
                      )}
                      <span className={done ? 'line-through opacity-80' : ''}>{step}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="rounded-2xl border border-[#133427]/15 bg-[#FAF9F4] p-5 space-y-2">
            <p className="text-xs font-semibold text-[#8B674A]">Active Chapter Voice Script</p>
            <h4 className="font-display text-sm font-bold text-[#133427]">{activeChapter.title}</h4>
            <p className="text-xs leading-relaxed text-[#1E2822]/85">{activeChapter.narration}</p>
          </div>
        </div>
      </div>

      {/* All Video Tutorials Catalog */}
      <div className="space-y-3 pt-2">
        <h2 className="font-display text-lg font-bold text-[#133427]">
          All Training Courses ({filteredTutorials.length})
        </h2>

        {filteredTutorials.length === 0 ? (
          <div className="rounded-2xl border border-[#133427]/15 bg-white p-8 text-center">
            <p className="text-sm font-semibold text-[#133427]">
              No tutorials matched your current filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('All');
                setSearchQuery('');
              }}
              className="mt-3 rounded-lg border border-[#133427]/20 px-4 py-2 text-xs font-semibold text-[#133427] hover:bg-[#DCE8D5]/50 cursor-pointer"
            >
              Show All Tutorials
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredTutorials.map((tut) => {
              const selected = tut.id === activeTutorial.id;
              return (
                <div
                  key={tut.id}
                  className={`rounded-2xl border overflow-hidden bg-white flex flex-col justify-between transition-colors ${
                    selected ? 'border-[#133427] ring-1 ring-[#133427]' : 'border-[#133427]/15'
                  }`}
                >
                  <div>
                    <div className="relative h-40 bg-[#0C241C]">
                      <img
                        src={tut.thumbnailUrl}
                        alt={tut.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                      <span className="absolute bottom-2.5 right-3 font-mono text-[11px] font-semibold text-[#FAF9F4] tabular-nums">
                        {tut.durationLabel}
                      </span>
                    </div>
                    <div className="p-4">
                      <p className="text-[11px] font-medium text-[#8B674A]">
                        {tut.category} · {tut.level} · {tut.chapters.length} chapters
                      </p>
                      <h3 className="mt-1 font-display text-sm sm:text-base font-bold text-[#133427] leading-snug">
                        {tut.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#1E2822]/75">
                        {tut.summary}
                      </p>
                    </div>
                  </div>
                  <div className="px-4 pb-4 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => selectTutorial(tut, true)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#133427] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0C241C] cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{selected && isPlaying ? 'Playing' : 'Watch Now'}</span>
                    </button>
                    {tut.recommendedRoute && (
                      <button
                        type="button"
                        onClick={() => onNavigate(tut.recommendedRoute!)}
                        className="text-xs font-semibold text-[#8B674A] hover:text-[#133427] hover:underline cursor-pointer"
                      >
                        Open Tool →
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

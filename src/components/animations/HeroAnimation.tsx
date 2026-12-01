import React, { useRef } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react';
import { ArrowRight, Compass, Sparkles } from 'lucide-react';
import { GENERATED_IMAGES } from '../../data/agriReferenceData';
import { FloatingLeaves } from './FloatingLeaves';

interface HeroAnimationProps {
  line1: string;
  line2: string;
  subheading: string;
  exploreLabel: string;
  startLabel: string;
  onExplore: () => void;
  onStart: () => void;
}

const SUNLIT_DUST = [
  { id: 'd1', left: '14%', top: '26%', delay: 0.2, duration: 7.5 },
  { id: 'd2', left: '34%', top: '18%', delay: 1.4, duration: 8.8 },
  { id: 'd3', left: '52%', top: '34%', delay: 0.9, duration: 9.2 },
  { id: 'd4', left: '68%', top: '22%', delay: 2.1, duration: 7.8 },
  { id: 'd5', left: '84%', top: '38%', delay: 1.1, duration: 8.4 },
];

export const HeroAnimation: React.FC<HeroAnimationProps> = ({
  line1,
  line2,
  subheading,
  exploreLabel,
  startLabel,
  onExplore,
  onStart,
}) => {
  const prefersReduced = useReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end start'],
  });

  const bgY = useTransform(scrollYProgress, [0, 1], ['0%', '14%']);
  const horizonY = useTransform(scrollYProgress, [0, 1], ['0%', '6%']);

  return (
    <section
      ref={sectionRef}
      className="relative overflow-hidden bg-[#102B20] text-[#F8F6EF] min-h-[640px] lg:min-h-[700px] flex items-center"
    >
      {/* Parallax Farmland Landscape Background */}
      <motion.div
        style={prefersReduced ? undefined : { y: bgY }}
        className="absolute inset-0 scale-105"
        aria-hidden="true"
      >
        <img
          src={GENERATED_IMAGES.heroFarmland}
          alt="Golden sunrise over lush green Indian agricultural fields"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-center opacity-50"
        />
        {/* Measured scrim for crisp WCAG AA text legibility */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#0C241C]/95 via-[#143527]/84 to-[#143527]/55" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0C241C]/90 via-transparent to-[#0C241C]/45" />
      </motion.div>

      {/* Opening Sunrise Behind Distant Mountain Silhouettes */}
      <motion.div
        style={prefersReduced ? undefined : { y: horizonY }}
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[340px] overflow-hidden"
      >
        {/* Rising Golden Sun & Warm Halo */}
        <motion.div
          initial={prefersReduced ? false : { y: 70, opacity: 0.2 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 1.8, ease: [0.16, 1, 0.3, 1] }}
          className="absolute right-[16%] sm:right-[21%] bottom-[135px] flex items-center justify-center"
        >
          <div className="h-56 w-56 rounded-full bg-gradient-to-t from-[#E6B86A]/40 via-[#F4D58D]/25 to-transparent blur-2xl animate-sun-pulse" />
          <div className="absolute h-20 w-20 rounded-full bg-gradient-to-b from-[#FCE6A9] via-[#E6B86A] to-[#C9784A] opacity-90 shadow-[0_0_50px_rgba(244,213,141,0.55)]" />
        </motion.div>

        {/* Distant Layered Mountains */}
        <svg
          viewBox="0 0 1440 240"
          preserveAspectRatio="none"
          className="absolute bottom-0 left-0 w-full h-[210px] opacity-60"
        >
          <path
            d="M0 190L170 118L330 164L510 92L700 156L890 82L1080 142L1260 96L1440 150V240H0Z"
            fill="#173D2D"
          />
          <path
            d="M0 205L210 150L410 185L630 128L850 176L1070 132L1280 172L1440 140V240H0Z"
            fill="#1D4A36"
          />
          <path
            d="M0 218C280 192 540 204 820 212C1090 218 1280 198 1440 212V240H0Z"
            fill="#0F2D20"
          />
        </svg>

        {/* Swaying Grass Blades along Foreground Edge */}
        {!prefersReduced && (
          <div className="absolute bottom-0 inset-x-0 flex justify-between px-4 opacity-50">
            {Array.from({ length: 18 }).map((_, i) => (
              <svg
                key={i}
                width="26"
                height="44"
                viewBox="0 0 26 44"
                fill="none"
                className="animate-grass-sway shrink-0"
                style={{ animationDelay: `${(i % 5) * 0.45}s` }}
              >
                <path d="M13 44C12 31 8 18 4 8" stroke="#6DAB72" strokeWidth="2.2" strokeLinecap="round" />
                <path d="M15 44C16 28 19 16 22 6" stroke="#9AD18B" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            ))}
          </div>
        )}
      </motion.div>

      {/* Soft Drifting Clouds */}
      {!prefersReduced && (
        <div
          aria-hidden="true"
          className="pointer-events-none hidden sm:flex absolute top-7 inset-x-0 justify-around opacity-20 animate-cloud-drift"
        >
          <svg width="240" height="60" viewBox="0 0 240 60" fill="none">
            <path
              d="M30 48H204C219 48 228 38 225 27C222 17 210 13 199 17C192 6 175 2 161 9C149 2 130 5 122 17C108 13 92 21 88 33C75 28 58 34 54 42C44 39 33 43 30 48Z"
              fill="#F8F6EF"
            />
          </svg>
          <svg width="200" height="52" viewBox="0 0 240 60" fill="none" className="hidden md:block">
            <path
              d="M30 48H204C219 48 228 38 225 27C222 17 210 13 199 17C192 6 175 2 161 9C149 2 130 5 122 17C108 13 92 21 88 33C75 28 58 34 54 42C44 39 33 43 30 48Z"
              fill="#DCE8D5"
            />
          </svg>
        </div>
      )}

      {/* Distant Gliding Birds & Fluttering Butterflies */}
      {!prefersReduced && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          <svg
            width="64"
            height="28"
            viewBox="0 0 64 28"
            fill="none"
            className="hidden sm:block absolute top-14 left-[36%] animate-bird-glide"
          >
            <path d="M4 14C9 9 14 9 18 14C22 9 27 9 32 14" stroke="#F8F6EF" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M36 9C40 5 44 5 47 9C50 5 54 5 58 9" stroke="#F4D58D" strokeWidth="1.4" strokeLinecap="round" />
          </svg>

          <svg
            width="22"
            height="18"
            viewBox="0 0 22 18"
            fill="none"
            className="hidden sm:block absolute top-[32%] left-[48%] animate-butterfly-flight opacity-85"
          >
            <path d="M11 9C7 2 1 3 3 9C1 13 6 15 11 10Z" fill="#F4D58D" />
            <path d="M11 9C15 2 21 3 19 9C21 13 16 15 11 10Z" fill="#E6B86A" />
          </svg>

          <svg
            width="18"
            height="15"
            viewBox="0 0 22 18"
            fill="none"
            className="hidden lg:block absolute top-[44%] right-[9%] animate-butterfly-flight opacity-75"
            style={{ animationDelay: '3s' }}
          >
            <path d="M11 9C7 2 1 3 3 9C1 13 6 15 11 10Z" fill="#9AD18B" />
            <path d="M11 9C15 2 21 3 19 9C21 13 16 15 11 10Z" fill="#DCE8D5" />
          </svg>

          {/* Sunlit Dust Particles */}
          {SUNLIT_DUST.map((dot) => (
            <motion.span
              key={dot.id}
              style={{ left: dot.left, top: dot.top }}
              className="absolute h-1.5 w-1.5 rounded-full bg-[#F4D58D]/55"
              animate={{
                y: [0, -18, 0],
                opacity: [0.2, 0.8, 0.2],
              }}
              transition={{
                duration: dot.duration,
                delay: dot.delay,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
            />
          ))}
        </div>
      )}

      <FloatingLeaves variant="hero" />

      {/* Main Hero Grid: Typography + "From Soil to Success" Interactive Scene Stage */}
      <div className="relative z-10 mx-auto max-w-7xl w-full px-6 py-16 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          {/* Left Column: Headline, Subtitle & Glassmorphism Actions */}
          <div className="lg:col-span-7">
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.45 }}
              className="mb-4 inline-flex items-center gap-2 text-xs font-medium tracking-wide text-[#F4D58D]"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#E6B86A]" aria-hidden="true" />
              <span>From Soil to Success · Apne Khet Se Bhavishya Tak, AI ka Saath! 🌱🚀</span>
            </motion.div>

            <h1
              className="font-display font-bold tracking-tight text-[#F8F6EF] leading-[1.1] text-balance"
              style={{ fontSize: 'clamp(2.25rem, 4.1vw, 3.65rem)' }}
            >
              <span className="block overflow-hidden">
                <motion.span
                  className="block"
                  initial={prefersReduced ? false : { y: '100%', opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.6, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                >
                  {line1}
                </motion.span>
              </span>
              <span className="block overflow-hidden mt-1">
                <motion.span
                  className="block text-[#DCE8D5]"
                  initial={prefersReduced ? false : { y: '100%', opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.6, delay: 0.22, ease: [0.16, 1, 0.3, 1] }}
                >
                  {line2}
                </motion.span>
              </span>
            </h1>

            <motion.p
              initial={prefersReduced ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.38, ease: [0.16, 1, 0.3, 1] }}
              className="mt-5 max-w-2xl text-base sm:text-lg leading-relaxed text-[#F8F6EF]/90"
            >
              {subheading}
            </motion.p>

            {/* Modern Glassmorphism CTA Buttons */}
            <motion.div
              initial={prefersReduced ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.52, ease: [0.16, 1, 0.3, 1] }}
              className="mt-8 flex flex-wrap items-center gap-4"
            >
              <motion.button
                type="button"
                onClick={onStart}
                whileHover={prefersReduced ? undefined : { y: -2 }}
                whileTap={prefersReduced ? undefined : { scale: 0.98 }}
                className="inline-flex items-center gap-2 rounded-xl border border-[#F4D58D]/45 bg-[#6DAB72]/90 backdrop-blur-md px-6 py-3.5 text-sm font-semibold text-[#0C241C] shadow-[0_10px_30px_rgba(12,36,28,0.35)] hover:bg-[#DCE8D5] transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4D58D]"
              >
                <span>{startLabel}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </motion.button>

              <motion.button
                type="button"
                onClick={onExplore}
                whileHover={prefersReduced ? undefined : { y: -2 }}
                whileTap={prefersReduced ? undefined : { scale: 0.98 }}
                className="inline-flex items-center gap-2 rounded-xl border border-[#F8F6EF]/30 bg-white/10 backdrop-blur-md px-6 py-3.5 text-sm font-semibold text-[#F8F6EF] shadow-[0_8px_24px_rgba(0,0,0,0.2)] hover:bg-white/20 transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F8F6EF]"
              >
                <Compass className="w-4 h-4 text-[#F4D58D]" aria-hidden="true" />
                <span>{exploreLabel}</span>
              </motion.button>
            </motion.div>
          </div>

          {/* Right Column: Live Animated "From Soil to Success" Scene Card */}
          <motion.div
            initial={prefersReduced ? false : { opacity: 0, scale: 0.95, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-5"
          >
            <div className="relative overflow-hidden rounded-2xl border border-[#F8F6EF]/20 bg-[#0C241C]/60 backdrop-blur-md p-5 shadow-[0_24px_60px_rgba(0,0,0,0.35)]">
              <div className="flex items-center justify-between text-[11px] font-medium text-[#DCE8D5] mb-3">
                <span className="font-semibold tracking-wider uppercase text-[#F4D58D]">
                  From Soil to Success
                </span>
                <span className="font-mono text-[#DCE8D5]/80">AI Field Cycle</span>
              </div>

              {/* Realistic "From Soil to Success" Photograph Stage */}
              <div className="relative aspect-video overflow-hidden rounded-xl border border-[#F8F6EF]/20 bg-[#143527]">
                <motion.img
                  src={GENERATED_IMAGES.soilToSuccessRealistic}
                  alt="Golden morning sunlight over rich Indian farmland soil and vibrant young green crop sprouts"
                  referrerPolicy="no-referrer"
                  initial={prefersReduced ? false : { scale: 1.06, opacity: 0.85 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
                  className="h-full w-full object-cover object-center"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0C241C]/80 via-transparent to-transparent" />
              </div>

              <div className="mt-3 flex items-center justify-between text-xs text-[#DCE8D5]/90">
                <span>Real Soil · Crop Health · Harvest</span>
                <span className="font-mono text-[#F4D58D]">Soil + Disease AI</span>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

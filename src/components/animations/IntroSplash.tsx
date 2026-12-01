import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { BRAND_LOGO_URL } from '../../data/agriReferenceData';

interface IntroSplashProps {
  onComplete: () => void;
}

export const IntroSplash: React.FC<IntroSplashProps> = ({ onComplete }) => {
  const prefersReduced = useReducedMotion();
  const [visible, setVisible] = useState(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return false;
    if (sessionStorage.getItem('kisansetu_intro_seen') === '1') return false;
    return true;
  });

  useEffect(() => {
    if (!visible) {
      onComplete();
      return;
    }
    const duration = prefersReduced ? 600 : 2800;
    const timer = window.setTimeout(() => {
      sessionStorage.setItem('kisansetu_intro_seen', '1');
      setVisible(false);
      onComplete();
    }, duration);
    return () => window.clearTimeout(timer);
  }, [visible, prefersReduced, onComplete]);

  const handleSkip = () => {
    sessionStorage.setItem('kisansetu_intro_seen', '1');
    setVisible(false);
    onComplete();
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          role="dialog"
          aria-label="KISAN SETU From Soil to Success introduction"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, y: -14 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-gradient-to-b from-[#112A20] via-[#1B4232] to-[#0C241C] px-6 text-[#F8F6EF]"
        >
          {/* Sunrise Horizon Glow */}
          <motion.div
            aria-hidden="true"
            initial={prefersReduced ? false : { y: 40, scale: 0.75, opacity: 0.2 }}
            animate={{ y: -8, scale: 1.05, opacity: 0.7 }}
            transition={{ duration: 1.6, ease: 'easeOut' }}
            className="pointer-events-none absolute top-[22%] h-64 w-64 rounded-full bg-gradient-to-t from-[#E6B86A]/35 via-[#F4D58D]/25 to-transparent blur-2xl"
          />

          <button
            type="button"
            onClick={handleSkip}
            className="absolute top-6 right-6 z-20 rounded-lg border border-[#F8F6EF]/25 bg-white/10 backdrop-blur-md px-4 py-2 text-xs font-semibold text-[#F8F6EF] hover:bg-white/20 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[#F4D58D]"
          >
            Skip Intro
          </button>

          <div className="relative z-10 flex flex-col items-center text-center max-w-md">
            {/* Stage 1: Soil to Sprout + Brand Emblem Reveal */}
            <div className="relative flex flex-col items-center">
              <motion.div
                initial={prefersReduced ? false : { scale: 0.85, opacity: 0, y: 12 }}
                animate={{ scale: 1, opacity: 1, y: 0 }}
                transition={{ duration: 0.75, delay: 0.65, ease: [0.16, 1, 0.3, 1] }}
                className="relative h-28 w-28 overflow-hidden rounded-3xl border-2 border-[#C9A86A]/70 bg-[#0C241C] shadow-[0_18px_50px_rgba(0,0,0,0.45)]"
              >
                <img
                  src={BRAND_LOGO_URL}
                  alt="KISAN SETU emblem"
                  className="h-full w-full object-cover"
                />
              </motion.div>

              {/* Animated Seed -> Root -> Sprout SVG beneath logo */}
              <svg width="210" height="62" viewBox="0 0 210 62" fill="none" aria-hidden="true" className="-mt-1">
                {/* Distant hill silhouette */}
                <path
                  d="M10 38C45 20 80 28 105 34C135 22 170 24 200 38"
                  stroke="#6DAB72"
                  strokeOpacity="0.35"
                  strokeWidth="1.5"
                />
                {/* Soil line */}
                <motion.path
                  d="M28 40H182"
                  stroke="#8B674A"
                  strokeWidth="3"
                  strokeLinecap="round"
                  initial={prefersReduced ? false : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.45 }}
                />
                {/* Seed */}
                <motion.ellipse
                  cx="105"
                  cy="38"
                  rx="6"
                  ry="4"
                  fill="#E6B86A"
                  initial={prefersReduced ? false : { y: -22, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.5, ease: 'easeOut' }}
                />
                {/* Spreading roots */}
                <motion.path
                  d="M105 40C102 47 95 52 86 55M105 40C108 48 115 53 125 56M105 40V58"
                  stroke="#C9A86A"
                  strokeOpacity="0.65"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  initial={prefersReduced ? false : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.65, delay: 0.45 }}
                />
                {/* Sprout growing upward */}
                <motion.path
                  d="M105 38V14"
                  stroke="#6DAB72"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  initial={prefersReduced ? false : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.6, delay: 0.55 }}
                />
                <motion.path
                  d="M105 26C105 26 91 25 87 16C96 14 102 20 105 26Z"
                  fill="#6DAB72"
                  initial={prefersReduced ? false : { scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.45, delay: 0.9 }}
                />
                <motion.path
                  d="M105 21C105 21 119 20 123 11C114 9 108 15 105 21Z"
                  fill="#DCE8D5"
                  initial={prefersReduced ? false : { scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.45, delay: 1.05 }}
                />
              </svg>
            </div>

            <motion.p
              initial={prefersReduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 1.0 }}
              className="mt-2 text-[11px] font-semibold tracking-[0.22em] uppercase text-[#E6B86A]"
            >
              From Soil to Success
            </motion.p>

            <motion.h1
              initial={prefersReduced ? false : { opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 1.15, ease: [0.16, 1, 0.3, 1] }}
              className="mt-2 font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F8F6EF]"
            >
              KISAN SETU
            </motion.h1>

            <motion.p
              initial={prefersReduced ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 1.4 }}
              className="mt-2 text-sm sm:text-base font-medium text-[#DCE8D5]"
            >
              Apne Khet Se Bhavishya Tak, AI ka Saath! 🌱🚀
            </motion.p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

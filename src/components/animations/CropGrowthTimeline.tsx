import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { GROWTH_STAGES } from '../../utils/agriLogic';
import type { GrowthStageName } from '../../types/agri';

interface CropGrowthTimelineProps {
  activeStage?: GrowthStageName;
  cropName?: string;
  daysElapsed?: number;
  progressPercent?: number;
}

export const CropGrowthTimeline: React.FC<CropGrowthTimelineProps> = ({
  activeStage = 'Growing crop',
  cropName,
  daysElapsed,
  progressPercent,
}) => {
  const prefersReduced = useReducedMotion();
  const activeIdx = Math.max(0, GROWTH_STAGES.indexOf(activeStage));
  const computedPercent =
    progressPercent ?? Math.round(((activeIdx + 1) / GROWTH_STAGES.length) * 100);

  return (
    <div className="w-full">
      {cropName && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-semibold text-[#1F4D3A]">
            {cropName} · Current Stage: {activeStage}
          </span>
          {daysElapsed !== undefined && (
            <span className="font-mono text-xs text-[#27332C]/70 tabular-nums">
              Day {daysElapsed} · {computedPercent}% cycle progress
            </span>
          )}
        </div>
      )}

      {/* Growing Progress Bar */}
      <div className="relative mb-6 h-2 w-full overflow-hidden rounded-full bg-[#DCE8D5]">
        <motion.div
          initial={prefersReduced ? false : { scaleX: 0 }}
          whileInView={{ scaleX: computedPercent / 100 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
          style={{ originX: 0 }}
          className="h-full w-full rounded-full bg-gradient-to-r from-[#8B674A] via-[#6DAB72] to-[#1F4D3A]"
        />
      </div>

      {/* 7 Stages */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
        {GROWTH_STAGES.map((stage, idx) => {
          const isReached = idx <= activeIdx;
          const isCurrent = idx === activeIdx;

          return (
            <motion.div
              key={stage}
              initial={prefersReduced ? false : { opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ duration: 0.35, delay: idx * 0.06 }}
              className={`flex flex-col items-center rounded-xl border p-3 text-center transition-colors ${
                isCurrent
                  ? 'border-[#1F4D3A] bg-[#DCE8D5]/55 shadow-sm'
                  : isReached
                    ? 'border-[#6DAB72]/50 bg-white'
                    : 'border-[#1F4D3A]/10 bg-[#F8F6EF]/60 opacity-75'
              }`}
            >
              {/* Lightweight SVG plant stage illustration */}
              <svg width="36" height="36" viewBox="0 0 36 36" fill="none" aria-hidden="true">
                <line x1="6" y1="30" x2="30" y2="30" stroke="#8B674A" strokeWidth="2" strokeLinecap="round" />
                {idx === 0 && <ellipse cx="18" cy="27" rx="4" ry="2.8" fill="#8B674A" />}
                {idx === 1 && (
                  <>
                    <ellipse cx="18" cy="28" rx="3.5" ry="2.2" fill="#8B674A" />
                    <path d="M18 26C18 22 20 19 22 18" stroke="#6DAB72" strokeWidth="2.2" strokeLinecap="round" />
                  </>
                )}
                {idx === 2 && (
                  <>
                    <path d="M18 29V18" stroke="#1F4D3A" strokeWidth="2.2" strokeLinecap="round" />
                    <path d="M18 22C14 21 12 18 12 16C15 16 17 18 18 22Z" fill="#6DAB72" />
                    <path d="M18 20C22 19 24 16 24 14C21 14 19 16 18 20Z" fill="#6DAB72" />
                  </>
                )}
                {idx === 3 && (
                  <>
                    <path d="M18 29V11" stroke="#1F4D3A" strokeWidth="2.4" strokeLinecap="round" />
                    <path d="M18 23C13 22 10 18 10 15C14 15 17 18 18 23Z" fill="#6DAB72" />
                    <path d="M18 18C23 17 26 13 26 10C22 10 19 13 18 18Z" fill="#1F4D3A" />
                  </>
                )}
                {idx === 4 && (
                  <>
                    <path d="M18 29V12" stroke="#1F4D3A" strokeWidth="2.4" strokeLinecap="round" />
                    <path d="M18 22C13 21 11 17 11 15C15 15 17 18 18 22Z" fill="#6DAB72" />
                    <circle cx="18" cy="10" r="3.5" fill="#C9784A" />
                  </>
                )}
                {idx === 5 && (
                  <>
                    <path d="M18 29V10" stroke="#1F4D3A" strokeWidth="2.5" strokeLinecap="round" />
                    <path d="M18 10C15 12 14 16 18 18C22 16 21 12 18 10Z" fill="#C9784A" />
                    <path d="M18 23C13 22 11 18 11 16C15 16 17 19 18 23Z" fill="#6DAB72" />
                  </>
                )}
                {idx === 6 && (
                  <>
                    <path d="M14 29V12M18 29V9M22 29V12" stroke="#C9784A" strokeWidth="2.2" strokeLinecap="round" />
                    <circle cx="18" cy="9" r="2.2" fill="#8B674A" />
                  </>
                )}
              </svg>
              <span className="mt-2 font-mono text-[11px] text-[#27332C]/60 tabular-nums">
                0{idx + 1}
              </span>
              <span className="mt-0.5 text-xs font-semibold text-[#1F4D3A]">{stage}</span>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
};

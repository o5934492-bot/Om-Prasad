import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

interface LoadingAnimationProps {
  label?: string;
}

export const LoadingAnimation: React.FC<LoadingAnimationProps> = ({
  label = 'Loading farm data...',
}) => {
  const prefersReduced = useReducedMotion();

  return (
    <div className="flex flex-col items-center justify-center py-10 text-center" role="status">
      <motion.svg
        width="44"
        height="44"
        viewBox="0 0 48 48"
        fill="none"
        aria-hidden="true"
        animate={prefersReduced ? undefined : { scale: [0.96, 1.04, 0.96] }}
        transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
      >
        <circle cx="24" cy="24" r="21" stroke="#DCE8D5" strokeWidth="3" />
        <path d="M24 34V16" stroke="#1F4D3A" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M24 25C24 25 14 24 12 17C19 16 23 20 24 25Z" fill="#6DAB72" />
        <path d="M24 21C24 21 34 19 36 12C29 11 25 16 24 21Z" fill="#1F4D3A" />
      </motion.svg>
      <p className="mt-3 text-sm font-medium text-[#1F4D3A]">{label}</p>
    </div>
  );
};

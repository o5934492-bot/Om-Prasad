import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { BRAND_LOGO_URL } from '../../data/agriReferenceData';

interface AnimatedLogoProps {
  onClick?: () => void;
  size?: 'sm' | 'md' | 'lg';
  light?: boolean;
  showWordmark?: boolean;
}

export const AnimatedLogo: React.FC<AnimatedLogoProps> = ({
  onClick,
  size = 'md',
  light = false,
  showWordmark = true,
}) => {
  const prefersReduced = useReducedMotion();
  const dimClass = size === 'sm' ? 'h-8 w-8 rounded-lg' : size === 'lg' ? 'h-12 w-12 rounded-xl' : 'h-9 w-9 rounded-xl';

  const content = (
    <span className="inline-flex items-center gap-2.5 group whitespace-nowrap shrink-0 select-none">
      <motion.span
        className={`relative inline-flex shrink-0 overflow-hidden bg-[#0C241C] border ${
          light ? 'border-[#C9A86A]/60' : 'border-[#C9A86A]/45'
        } shadow-sm ${dimClass}`}
        initial={prefersReduced ? false : { scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        whileHover={prefersReduced ? undefined : { scale: 1.06, rotate: -2 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      >
        <img
          src={BRAND_LOGO_URL}
          alt="KISAN SETU logo"
          className="h-full w-full object-cover"
        />
      </motion.span>

      {showWordmark && (
        <motion.span
          initial={prefersReduced ? false : { opacity: 0, y: 3 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className={`font-display font-bold tracking-tight ${
            size === 'lg' ? 'text-2xl' : size === 'sm' ? 'text-base' : 'text-lg'
          } ${light ? 'text-[#F8F6EF]' : 'text-[#1F4D3A]'}`}
        >
          KISAN SETU
        </motion.span>
      )}
    </span>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label="KISAN SETU — Go to home"
        className="inline-flex items-center rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[#6DAB72] cursor-pointer"
      >
        {content}
      </button>
    );
  }

  return content;
};

import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

interface AnimatedCardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  delay?: number;
}

export const AnimatedCard: React.FC<AnimatedCardProps> = ({
  children,
  className = '',
  onClick,
  delay = 0,
}) => {
  const prefersReduced = useReducedMotion();

  const sharedClasses = `rounded-xl border border-[#1F4D3A]/12 bg-white transition-colors duration-200 hover:border-[#6DAB72] hover:shadow-[0_10px_28px_-10px_rgba(31,77,58,0.18)] ${className}`;

  if (onClick) {
    return (
      <motion.button
        type="button"
        onClick={onClick}
        initial={prefersReduced ? false : { opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.1 }}
        whileHover={prefersReduced ? undefined : { y: -4 }}
        whileTap={prefersReduced ? undefined : { scale: 0.985 }}
        transition={{ duration: 0.28, delay, ease: [0.16, 1, 0.3, 1] }}
        className={`text-left w-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4D3A] ${sharedClasses}`}
      >
        {children}
      </motion.button>
    );
  }

  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0, y: 14 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.1 }}
      whileHover={prefersReduced ? undefined : { y: -3 }}
      transition={{ duration: 0.28, delay, ease: [0.16, 1, 0.3, 1] }}
      className={sharedClasses}
    >
      {children}
    </motion.div>
  );
};

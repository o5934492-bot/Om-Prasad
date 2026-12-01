import React from 'react';
import { useReducedMotion } from 'motion/react';

interface FloatingLeavesProps {
  variant?: 'hero' | 'subtle';
}

export const FloatingLeaves: React.FC<FloatingLeavesProps> = ({ variant = 'subtle' }) => {
  const prefersReduced = useReducedMotion();
  if (prefersReduced) return null;

  const leaves =
    variant === 'hero'
      ? [
          { top: '16%', left: '8%', delay: '0s', size: 22, opacity: 0.32 },
          { top: '28%', right: '10%', delay: '2.2s', size: 18, opacity: 0.28 },
          { bottom: '20%', left: '14%', delay: '4.1s', size: 16, opacity: 0.24 },
        ]
      : [
          { top: '12%', right: '5%', delay: '0s', size: 18, opacity: 0.16 },
          { bottom: '18%', left: '4%', delay: '3.4s', size: 15, opacity: 0.14 },
        ];

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {leaves.map((leaf, i) => (
        <svg
          key={i}
          width={leaf.size}
          height={leaf.size}
          viewBox="0 0 24 24"
          fill="none"
          style={{
            position: 'absolute',
            top: leaf.top,
            left: (leaf as any).left,
            right: (leaf as any).right,
            bottom: (leaf as any).bottom,
            opacity: leaf.opacity,
            animationDelay: leaf.delay,
          }}
          className="animate-float-slow"
        >
          <path
            d="M20 4C12 4 5 10 5 18C13 18 20 12 20 4Z"
            fill="#6DAB72"
          />
          <path
            d="M5 18C9 14 13 10 18 6"
            stroke="#1F4D3A"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
        </svg>
      ))}
    </div>
  );
};

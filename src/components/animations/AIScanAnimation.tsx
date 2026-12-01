import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Sparkles } from 'lucide-react';

interface AIScanAnimationProps {
  imageUrl: string;
  isScanning: boolean;
  statusText?: string;
}

export const AIScanAnimation: React.FC<AIScanAnimationProps> = ({
  imageUrl,
  isScanning,
  statusText = 'KISAN SETU AI is examining your plant...',
}) => {
  const prefersReduced = useReducedMotion();

  return (
    <div className="relative overflow-hidden rounded-xl border-2 border-[#6DAB72]/50 bg-[#143326]/5">
      <img
        src={imageUrl}
        alt="Uploaded crop leaf for KISAN SETU vision inspection"
        referrerPolicy="no-referrer"
        className="w-full h-64 sm:h-72 object-cover"
      />

      {isScanning && (
        <>
          {/* Scanning corner brackets */}
          <div className="pointer-events-none absolute inset-3 rounded-lg border-2 border-[#6DAB72]" />

          {/* Moving scanning beam */}
          {!prefersReduced && (
            <div className="pointer-events-none absolute inset-x-3 top-3 bottom-3 overflow-hidden">
              <div className="h-1 w-full bg-gradient-to-r from-transparent via-[#6DAB72] to-transparent shadow-[0_0_16px_rgba(109,171,114,0.9)] animate-scan-beam" />
            </div>
          )}

          {/* Bottom status indicator */}
          <div className="absolute inset-x-0 bottom-0 bg-[#143326]/88 px-4 py-3 text-[#F8F6EF]">
            <div className="flex items-center justify-between gap-3 text-xs font-medium">
              <span className="inline-flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#6DAB72]" aria-hidden="true" />
                <span>{statusText}</span>
              </span>
              <span className="font-mono text-[#DCE8D5]">Vision Active</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
              <motion.div
                className="h-full bg-[#6DAB72]"
                initial={{ width: '12%' }}
                animate={{ width: '92%' }}
                transition={{ duration: 4.5, ease: 'easeInOut' }}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
};

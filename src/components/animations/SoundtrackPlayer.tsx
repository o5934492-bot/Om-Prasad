import React, { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Music2, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import {
  agroSoundtrack,
  SOUNDTRACK_TRACKS,
  type SoundtrackState,
  type SoundtrackTrackId,
} from '../../utils/soundtrack';

interface SoundtrackPlayerProps {
  compact?: boolean;
  className?: string;
}

export const SoundtrackPlayer: React.FC<SoundtrackPlayerProps> = ({
  compact = false,
  className = '',
}) => {
  const prefersReduced = useReducedMotion();
  const [audioState, setAudioState] = useState<SoundtrackState>(() => agroSoundtrack.getState());

  useEffect(() => {
    const unsub = agroSoundtrack.subscribe(setAudioState);
    return () => {
      unsub();
    };
  }, []);

  const currentTrack =
    SOUNDTRACK_TRACKS.find((t) => t.id === audioState.trackId) ?? SOUNDTRACK_TRACKS[0];

  const barHeights = [0.45, 0.9, 0.65, 1.0, 0.55];

  return (
    <div
      className={`rounded-2xl border border-[#C89F47]/35 bg-gradient-to-r from-[#0C241C] via-[#133427] to-[#1A4535] text-[#FAF9F4] shadow-sm ${
        compact ? 'px-4 py-3' : 'p-4 sm:p-5'
      } ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => agroSoundtrack.toggle()}
            aria-label={audioState.isPlaying ? 'Pause Soundtrack' : 'Play Soundtrack'}
            className="h-10 w-10 rounded-full bg-[#C89F47] text-[#0C241C] flex items-center justify-center shrink-0 hover:bg-[#E5C77B] transition-colors cursor-pointer shadow-sm"
          >
            {audioState.isPlaying ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Music2 className="w-3.5 h-3.5 text-[#E5C77B] shrink-0" />
              <p className="text-xs font-bold tracking-wide text-[#E5C77B] uppercase truncate">
                Farm Ambient Soundtrack
              </p>
              {/* Equalizer Bars */}
              <div className="flex items-end gap-0.5 h-3.5 ml-1" aria-hidden="true">
                {barHeights.map((h, i) => (
                  <motion.span
                    key={i}
                    className="w-0.5 rounded-full bg-[#E5C77B]"
                    animate={
                      audioState.isPlaying && !audioState.muted && !prefersReduced
                        ? { height: [`${Math.round(h * 35)}%`, '100%', `${Math.round(h * 45)}%`] }
                        : { height: audioState.isPlaying ? `${Math.round(h * 75)}%` : '25%' }
                    }
                    transition={{
                      duration: 0.55 + i * 0.11,
                      repeat: audioState.isPlaying && !prefersReduced ? Infinity : 0,
                      ease: 'easeInOut',
                    }}
                  />
                ))}
              </div>
            </div>
            <p className="text-xs sm:text-sm font-semibold text-white truncate">
              {currentTrack.title}
            </p>
            {!compact && (
              <p className="text-[11px] text-[#FAF9F4]/70 truncate">{currentTrack.subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Select soundtrack theme"
            value={audioState.trackId}
            onChange={(e) => agroSoundtrack.setTrack(e.target.value as SoundtrackTrackId)}
            className="rounded-lg border border-[#E5C77B]/30 bg-[#0C241C] px-2.5 py-1.5 text-xs font-medium text-[#FAF9F4] focus:border-[#E5C77B] focus:outline-none cursor-pointer"
          >
            {SOUNDTRACK_TRACKS.map((track) => (
              <option key={track.id} value={track.id} className="bg-[#0C241C] text-[#FAF9F4]">
                {track.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => agroSoundtrack.setMuted(!audioState.muted)}
            aria-label={audioState.muted ? 'Unmute Soundtrack' : 'Mute Soundtrack'}
            className="rounded-lg border border-[#FAF9F4]/20 bg-white/10 p-2 text-[#FAF9F4] hover:bg-white/20 transition-colors cursor-pointer"
          >
            {audioState.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          {!compact && (
            <input
              type="range"
              aria-label="Soundtrack volume"
              min="0"
              max="1"
              step="0.05"
              value={audioState.muted ? 0 : audioState.volume}
              onChange={(e) => agroSoundtrack.setVolume(Number(e.target.value))}
              className="w-20 accent-[#C89F47] cursor-pointer"
            />
          )}
        </div>
      </div>
    </div>
  );
};

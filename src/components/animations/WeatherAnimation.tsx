import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { useReducedMotion } from 'motion/react';

interface WeatherAnimationProps {
  weatherCode: number;
  windSpeed: number;
  precipitationProb: number;
  isDay?: boolean;
  compact?: boolean;
}

export function describeWmoCode(code: number): {
  label: string;
  condition: 'clear' | 'cloudy' | 'rain' | 'storm';
} {
  if (code === 0 || code === 1) return { label: 'Clear Sky', condition: 'clear' };
  if (code === 2 || code === 3 || code === 45 || code === 48) {
    return { label: code >= 45 ? 'Mist / Fog' : 'Partly Cloudy', condition: 'cloudy' };
  }
  if (code >= 95) return { label: 'Thunderstorm', condition: 'storm' };
  if (code >= 51) return { label: 'Rain / Showers', condition: 'rain' };
  return { label: 'Partly Cloudy', condition: 'cloudy' };
}

export const WeatherAnimation: React.FC<WeatherAnimationProps> = ({
  weatherCode,
  windSpeed,
  precipitationProb,
  isDay = true,
  compact = false,
}) => {
  const prefersReduced = useReducedMotion();
  const { label, condition } = describeWmoCode(weatherCode);
  const hasAlert = precipitationProb >= 65 || windSpeed >= 22 || condition === 'storm';

  const size = compact ? 56 : 76;

  return (
    <div className="flex items-center gap-3">
      <div
        className="relative flex items-center justify-center rounded-xl bg-[#DCE8D5]/50 border border-[#1F4D3A]/10 p-2 shrink-0"
        style={{ width: size, height: size }}
        aria-label={`Weather condition: ${label}`}
      >
        <svg viewBox="0 0 64 64" className="w-full h-full overflow-visible" aria-hidden="true">
          {/* Sun (shown only on clear or partly cloudy day) */}
          {(condition === 'clear' || condition === 'cloudy') && (
            <g className={condition === 'clear' && !prefersReduced ? 'origin-center animate-sun-rotate' : ''}>
              <circle cx={condition === 'cloudy' ? 24 : 32} cy={condition === 'cloudy' ? 24 : 32} r="10" fill={isDay ? '#C9784A' : '#8B674A'} />
              {condition === 'clear' &&
                [0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                  <line
                    key={deg}
                    x1="32"
                    y1="14"
                    x2="32"
                    y2="18"
                    stroke="#C9784A"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    transform={`rotate(${deg} 32 32)`}
                  />
                ))}
            </g>
          )}

          {/* Cloud (shown for cloudy, rain, storm) */}
          {(condition === 'cloudy' || condition === 'rain' || condition === 'storm') && (
            <g className={!prefersReduced ? 'animate-cloud-drift' : ''}>
              <path
                d="M18 42H47C52 42 55 38 54 33C53 29 49 27 45 28C43 22 36 20 31 23C26 20 19 23 17 29C13 30 11 34 12 38C13 41 15 42 18 42Z"
                fill={condition === 'storm' ? '#4C5B52' : '#FFFFFF'}
                stroke="#1F4D3A"
                strokeOpacity="0.22"
                strokeWidth="1.5"
              />
            </g>
          )}

          {/* Rain drops (ONLY when actual condition is rain or storm) */}
          {(condition === 'rain' || condition === 'storm') && (
            <g>
              {[22, 32, 42].map((x, idx) => (
                <line
                  key={x}
                  x1={x}
                  y1="44"
                  x2={x - 2}
                  y2="52"
                  stroke="#1F4D3A"
                  strokeWidth="2"
                  strokeLinecap="round"
                  className={!prefersReduced ? 'animate-rain-fall' : ''}
                  style={{ animationDelay: `${idx * 0.35}s` }}
                />
              ))}
            </g>
          )}

          {/* Wind flow lines (when windSpeed >= 12 km/h) */}
          {windSpeed >= 12 && (
            <g>
              <path
                d="M10 54H34C37 54 38 51 36 49"
                stroke="#6DAB72"
                strokeWidth="1.8"
                strokeLinecap="round"
                fill="none"
                className={!prefersReduced ? 'animate-wind-flow' : ''}
              />
            </g>
          )}
        </svg>

        {hasAlert && (
          <span
            title="Weather caution active"
            className="absolute -top-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-[#C9784A] text-white shadow-sm"
          >
            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
        )}
      </div>

      {!compact && (
        <div>
          <p className="text-sm font-semibold text-[#1F4D3A]">{label}</p>
          <p className="text-xs text-[#27332C]/70 tabular-nums">
            Rain chance {precipitationProb}% · Wind {Math.round(windSpeed)} km/h
          </p>
        </div>
      )}
    </div>
  );
};

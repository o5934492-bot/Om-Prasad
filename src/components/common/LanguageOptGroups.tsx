import React from 'react';
import {
  INDIAN_LANGUAGE_OPTIONS,
  WORLD_LANGUAGE_OPTIONS,
} from '../../data/translations';

export const LanguageOptGroups: React.FC = () => (
  <>
    <optgroup label={`All Indian Languages (${INDIAN_LANGUAGE_OPTIONS.length})`}>
      {INDIAN_LANGUAGE_OPTIONS.map((opt) => (
        <option key={opt.code} value={opt.code}>
          {opt.nativeLabel === opt.englishLabel
            ? opt.englishLabel
            : `${opt.nativeLabel} (${opt.englishLabel})`}
        </option>
      ))}
    </optgroup>
    <optgroup label={`Worldwide Languages (${WORLD_LANGUAGE_OPTIONS.length})`}>
      {WORLD_LANGUAGE_OPTIONS.map((opt) => (
        <option key={opt.code} value={opt.code}>
          {opt.nativeLabel === opt.englishLabel
            ? opt.englishLabel
            : `${opt.nativeLabel} (${opt.englishLabel})`}
        </option>
      ))}
    </optgroup>
  </>
);

export const ChatLanguageOptGroups: React.FC = () => (
  <>
    <option value="auto">Auto-Detect (Any Language)</option>
    <LanguageOptGroups />
  </>
);

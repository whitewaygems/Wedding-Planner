import { useEffect, useState } from 'react';
import { FontScale } from '../types/wedding';

const STORAGE_KEY = 'wanwiwah_font_scale';

function readStoredFontScale(): FontScale {
  try {
    const val = window.localStorage.getItem(STORAGE_KEY);
    if (val === 'sm' || val === 'md' || val === 'lg' || val === 'xl') return val;
  } catch {
    // Ignore storage access errors
  }
  return 'md';
}

export function useFontScale() {
  const [fontScale, setFontScaleState] = useState<FontScale>(() =>
    typeof window !== 'undefined' ? readStoredFontScale() : 'md'
  );

  useEffect(() => {
    document.documentElement.dataset.fontScale = fontScale;
    try {
      window.localStorage.setItem(STORAGE_KEY, fontScale);
    } catch {
      // Ignore storage access errors
    }
  }, [fontScale]);

  return {
    fontScale,
    setFontScale: setFontScaleState,
  };
}

'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { PublicLang, UI_COPY } from '@/lib/i18n/public-translations';

interface LanguageContextValue {
  lang: PublicLang;
  setLang: (next: PublicLang) => void;
  toggleLang: () => void;
  copy: (typeof UI_COPY)['en'] | (typeof UI_COPY)['hi'];
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

export function LanguageProvider({
  initialLang = 'en',
  children,
}: {
  initialLang?: PublicLang;
  children: React.ReactNode;
}) {
  const [lang, setLangState] = useState<PublicLang>(initialLang);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('srm_lang');
      if (saved === 'en' || saved === 'hi') {
        setLangState(saved);
        document.documentElement.lang = saved;
      } else {
        document.documentElement.lang = initialLang;
      }
    } catch {
      document.documentElement.lang = initialLang;
    }
  }, [initialLang]);

  const setLang = React.useCallback((next: PublicLang) => {
    setLangState(next);
    try {
      localStorage.setItem('srm_lang', next);
      document.cookie = `srm_lang=${next}; path=/; max-age=31536000; SameSite=Lax`;
      document.documentElement.lang = next;
    } catch {
      // ignore storage failure
    }
  }, []);

  const toggleLang = React.useCallback(() => {
    setLang(lang === 'en' ? 'hi' : 'en');
  }, [lang, setLang]);

  return (
    <LanguageContext.Provider
      value={{
        lang,
        setLang,
        toggleLang,
        copy: UI_COPY[lang],
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within LanguageProvider');
  }
  return ctx;
}

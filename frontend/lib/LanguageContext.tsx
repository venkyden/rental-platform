'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { translations, Language } from './i18n';
import { frenchTypography } from './frenchTypography';

interface LanguageContextType {
    language: Language;
    setLanguage: (lang: Language) => void;
    t: (key: string, params?: Record<string, string | number>, fallback?: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: ReactNode }) {
    // French-first: the product is built around French law (loi 89, DPE, Décret
    // 2015-587) and the served legal pages are French. This also matches the
    // lang="fr" that layout.tsx renders server-side — defaulting to 'en' here
    // meant the effect below immediately contradicted the served markup.
    // A returning user's stored choice still wins, hydrated just below.
    const [language, setLanguage] = useState<Language>('fr');

    // Hydrate language preference from localStorage
    useEffect(() => {
        const saved = localStorage.getItem('app-language') as Language | null;
        if (saved && (saved === 'en' || saved === 'fr')) {
            setLanguage(saved);
        }
    }, []);

    // Dynamically update document html lang attribute
    useEffect(() => {
        if (typeof document !== 'undefined') {
            document.documentElement.lang = language;
        }
    }, [language]);

    const handleSetLanguage = (lang: Language) => {
        setLanguage(lang);
        localStorage.setItem('app-language', lang);
    };

    const t = React.useCallback((key: string, params?: Record<string, string | number>, fallback?: string): string => {
        if (!key || typeof key !== 'string') return fallback !== undefined ? fallback : '';
        const keys = key.split('.');
        let value: any = translations[language];

        for (const k of keys) {
            if (value && typeof value === 'object' && k in value) {
                value = value[k];
            } else {
                return fallback !== undefined ? fallback : key;
            }
        }

        if (typeof value !== 'string') return fallback !== undefined ? fallback : key;

        // Before {{params}} are filled in, so names and other user data are never touched.
        if (language === 'fr') value = frenchTypography(value);

        // Simple interpolation: replaces {{name}} with params.name
        if (params) {
            Object.entries(params).forEach(([k, v]) => {
                value = value.replace(new RegExp(`{{${k}}}`, 'g'), String(v));
            });
        }

        return value;
    }, [language]);

    const contextValue = React.useMemo(() => ({
        language,
        setLanguage: handleSetLanguage,
        t
    }), [language, t]);

    return (
        <LanguageContext.Provider value={contextValue}>
            {children}
        </LanguageContext.Provider>
    );
}

export function useLanguage() {
    const context = useContext(LanguageContext);
    if (context === undefined) {
        throw new Error('useLanguage must be used within a LanguageProvider');
    }
    return context;
}

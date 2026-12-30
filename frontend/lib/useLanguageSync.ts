import { useEffect, useRef } from 'react';
import { apiClient } from './api';
import { useLanguage } from './LanguageContext';

interface Person { id: string; contact_preferences?: Record<string, unknown> | null }

/** Keep the account's language, which emails are written in, the same as the one on screen. */
export function useLanguageSync(user: Person | null) {
    const { language, setLanguage } = useLanguage();
    const kept = useRef<{ id: string; language: unknown } | null>(null);

    useEffect(() => {
        if (!user) return;
        if (!kept.current || kept.current.id !== user.id) {
            const saved = user.contact_preferences?.language;
            kept.current = { id: user.id, language: saved };
            // Nothing chosen on this device yet: take the account's.
            if ((saved === 'fr' || saved === 'en') && !localStorage.getItem('app-language')) {
                setLanguage(saved);
                return;
            }
        }
        if (kept.current.language === language) return;
        kept.current.language = language;
        apiClient.client.patch('/auth/me/preferences', { contact_preferences: { language } })
            .catch(() => { /* sent again at the next visit */ });
        // eslint-disable-next-line react-hooks/exhaustive-deps -- setLanguage is new at each render
    }, [user, language]);
}

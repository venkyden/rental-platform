'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useLanguage } from '@/lib/LanguageContext';
import type { Language } from '@/lib/i18n';

/**
 * The blog has one address per language. The menu and footer follow the address,
 * and the language button in the menu goes to the other address.
 */
export default function BlogLanguage({ lang }: { lang: Language }) {
    const { language, setLanguage } = useLanguage();
    const router = useRouter();
    const followed = useRef(false);

    // Saved on arrival, so that the provider reads this language and not an older choice.
    useEffect(() => { setLanguage(lang); }, []);

    useEffect(() => {
        if (language === lang) followed.current = true;
        else if (followed.current) router.push(`/blog/${language}`);
    }, [language, lang, router]);

    return null;
}

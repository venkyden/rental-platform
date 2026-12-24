'use client';

import { useEffect, useRef } from 'react';
import { useAuth } from '@/lib/useAuth';
import { useLanguage } from '@/lib/LanguageContext';
import { AuthHeading } from '@/components/auth/AuthParts';

/**
 * Signs the person out (server session revoked, user forgotten here) and
 * lands them on the landing page. AuthContext.logout does all three.
 */
export default function LogoutPage() {
    const { logout } = useAuth();
    const { t } = useLanguage();
    const started = useRef(false);

    useEffect(() => {
        // Strict Mode mounts effects twice in development; sign out once.
        if (started.current) return;
        started.current = true;
        void logout();
    }, [logout]);

    return (
        <div className="flex flex-col">
            <AuthHeading
                lead={t('auth.logout.lead', undefined, 'Signing you')}
                accent={t('auth.logout.accent', undefined, 'out.')}
            />
            <p role="status" className="mt-5 text-[15px] text-zinc-600">
                {t('auth.logout.subtitle', undefined, 'Closing your session on this device...')}
            </p>
        </div>
    );
}

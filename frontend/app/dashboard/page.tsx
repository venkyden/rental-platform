'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/useAuth';
import { useLanguage } from '@/lib/LanguageContext';
import TenantHome, { QuietSkeleton } from '@/components/tenant/TenantHome';

/** Where every non-tenant role belongs. Anything not listed goes to the public home. */
const ROLE_HOME: Record<string, string> = {
    landlord: '/dashboard/landlord',
    property_manager: '/dashboard/landlord',
    admin: '/admin/reports',
};

export default function DashboardPage() {
    const { user } = useAuth();
    const router = useRouter();
    const { t } = useLanguage();
    const isTenant = user?.role === 'tenant';

    useEffect(() => {
        if (user && user.role !== 'tenant') {
            router.replace(ROLE_HOME[user.role] ?? '/');
        }
    }, [user, router]);

    // Until the role is known (and while a non-tenant is being redirected) show
    // only neutral placeholders, so no one sees a flash of the tenant screen.
    if (!user || !isTenant) {
        return <QuietSkeleton label={t('tenantHome.loading')} />;
    }

    return <TenantHome user={user} />;
}

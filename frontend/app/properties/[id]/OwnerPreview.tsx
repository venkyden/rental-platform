'use client';

import { useEffect, useState } from 'react';
import NotFound from '@/app/not-found';
import { apiClient } from '@/lib/api';
import { useAuth } from '@/lib/useAuth';
import { useLanguage } from '@/lib/LanguageContext';
import PropertyDetailClient from './PropertyDetailClient';

/** A listing the public can't read, such as a draft: ask again with the reader's own session. */
export default function OwnerPreview({ id }: { id: string }) {
    const { user, loading } = useAuth();
    const { t } = useLanguage();
    const [property, setProperty] = useState<any>(undefined);

    useEffect(() => {
        if (loading) return;
        if (!user) {
            setProperty(null);
            return;
        }
        apiClient.client.get(`/properties/${id}`).then((res) => setProperty(res.data), () => setProperty(null));
    }, [id, user, loading]);

    if (property === undefined) {
        return <p className="min-h-screen flex items-center justify-center text-zinc-500">{t('common.loading')}</p>;
    }
    return property ? <PropertyDetailClient initialProperty={property} /> : <NotFound />;
}

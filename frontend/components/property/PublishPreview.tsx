'use client';

import Link from 'next/link';
import { useAuth } from '@/lib/useAuth';
import { useLanguage } from '@/lib/LanguageContext';

/** The last look before a listing goes online: the page below is the one students will see. */
export default function PublishPreview({ onPublish, publishing }: { onPublish: () => void; publishing: boolean }) {
    const { user } = useAuth();
    const { t } = useLanguage();
    return (
        <section className="mb-10 rounded-[2rem] border border-gold bg-white p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="space-y-2">
                <h2 className="font-display text-2xl text-zinc-950">{t('properties.preview.title')}</h2>
                <p className="text-zinc-600">{t('properties.preview.body')}</p>
                {!user?.identity_verified && <p className="font-semibold text-zinc-900">{t('properties.preview.identity')}</p>}
            </div>
            {user?.identity_verified ? (
                <button onClick={onPublish} disabled={publishing} className="btn-primary shrink-0">{t('property.actions.publishNow')}</button>
            ) : (
                <Link href="/verification" className="btn-primary shrink-0 text-center">{t('properties.preview.identityAction')}</Link>
            )}
        </section>
    );
}

'use client';

import { useState } from 'react';
import { apiClient } from '@/lib/api';
import { useLanguage } from '@/lib/LanguageContext';
import ReasonForm from './ReasonForm';

const CATEGORIES = ['discrimination', 'scam', 'misleading', 'unsafe_housing', 'other_illegal'];

/** Takes a listing offline after Roomivo's own check. It is reversed from the reports page. */
export default function TakeDown({ listingId, onDone }: { listingId: string; onDone: () => void }) {
    const { t } = useLanguage();
    const [category, setCategory] = useState('');
    const [ground, setGround] = useState('');
    const field = 'mt-1.5 w-full !rounded-2xl border border-zinc-300 bg-white px-4 py-3';

    const send = async (reason: string) => {
        await apiClient.client.post(`/reports/admin/listings/${listingId}/take-down`, { category, ground, reason });
        onDone();
    };
    return (
        <ReasonForm label={t('admin.listings.takeDown')} hint={t('admin.reasonSent')} ready={Boolean(category && ground)} onSubmit={send}>
            <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm font-semibold">{t('admin.listings.category')}
                    <select value={category} onChange={(e) => setCategory(e.target.value)} className={field}>
                        <option value="">{t('admin.choose')}</option>
                        {CATEGORIES.map((c) => <option key={c} value={c}>{t(`report.reasons.${c}`)}</option>)}
                    </select>
                </label>
                <label className="text-sm font-semibold">{t('reportsAdmin.ground')}
                    <select value={ground} onChange={(e) => setGround(e.target.value)} className={field}>
                        <option value="">{t('admin.choose')}</option>
                        <option value="illegal">{t('reportsAdmin.groundIllegal')}</option>
                        <option value="terms">{t('reportsAdmin.groundTerms')}</option>
                    </select>
                </label>
            </div>
        </ReasonForm>
    );
}

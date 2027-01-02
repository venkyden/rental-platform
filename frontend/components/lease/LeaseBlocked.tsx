import { useState } from 'react';
import { apiClient } from '@/lib/api';
import { apiErrorMessage } from '@/lib/apiError';
import { useLanguage } from '@/lib/LanguageContext';
import { Button, buttonClasses } from '@/components/ui/Button';

export type ForbiddenPassage = { code: string; note: string; passage: string };

const MAX_PASSAGES = 20; // as on the server: a longer list can't be checked by a person

/** The landlord's own lease holds a wording the law forbids: what was read, and the ways on. */
export function LeaseBlocked({ leaseId, passages, review, isLandlord, busy, replace, reload }: {
    leaseId: string; passages: ForbiddenPassage[]; review?: string | null; isLandlord: boolean; busy: boolean;
    replace: (file: File) => void; reload: () => Promise<void>;
}) {
    const { t } = useLanguage();
    const [error, setError] = useState('');
    const [asking, setAsking] = useState(false);

    const reportReading = async () => {
        setAsking(true);
        setError('');
        try {
            await apiClient.client.post(`/esign/leases/${leaseId}/reading-error`);
            await reload();
        } catch (err: any) {
            setError(apiErrorMessage(err, t, t('esign.blocked.failed')));
        } finally {
            setAsking(false);
        }
    };

    return (
        <section className="mb-8 rounded-[1.75rem] border border-gold-line bg-gold-wash p-6">
            <h4 className="text-xl text-zinc-950">{t('esign.blocked.title')}</h4>
            <p className="mt-2 max-w-2xl text-[15px] text-zinc-700">{t(isLandlord ? 'esign.blocked.body' : 'esign.blocked.tenant')}</p>
            <ul className="mt-4 space-y-3">
                {passages.map((p, i) => (
                    <li key={i} className="border-l-2 border-gold pl-4">
                        <p className="break-words italic text-zinc-700">« …{p.passage}… »</p>
                        <p className="mt-1 text-sm font-semibold text-zinc-950">{p.note}</p>
                    </li>
                ))}
            </ul>
            <p className="mt-4 text-sm text-zinc-600">{t('esign.blocked.notAdvice')}</p>
            {review && <p role="status" className="mt-4 font-semibold text-zinc-950">{t(`esign.blocked.review.${review}`)}</p>}
            {error && <p role="alert" className="mt-4 text-rose-700">{error}</p>}
            {isLandlord && (
                <div className="mt-5 flex flex-wrap gap-3">
                    <label className={buttonClasses('primary', 'cursor-pointer focus-within:ring-2 focus-within:ring-gold')}>
                        {t('esign.blocked.replace')}
                        <input type="file" accept="application/pdf" className="sr-only" name="corrected-lease" disabled={busy}
                            onChange={(e) => { const f = e.target.files?.[0]; if (f) replace(f); e.target.value = ''; }} />
                    </label>
                    {!review && passages.length < MAX_PASSAGES && <Button variant="secondary" disabled={busy || asking} onClick={reportReading}>{t('esign.blocked.misread')}</Button>}
                </div>
            )}
        </section>
    );
}

import { useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { apiClient } from '@/lib/api';
import { apiErrorMessage } from '@/lib/apiError';
import { useLanguage } from '@/lib/LanguageContext';
import { Button, ButtonLink, buttonClasses } from '@/components/ui/Button';

export type ForbiddenPassage = { code: string; note: string; passage: string };

const MAX_PASSAGES = 20; // as on the server: a longer list can't be checked by a person

const FORBIDDEN_LIST = 'https://www.service-public.gouv.fr/particuliers/vosdroits/F35152';

/** Start again from the official lease, with the rent, dates and deposit already agreed. */
export function RedoLease({ leaseId }: { leaseId: string }) {
    const { t } = useLanguage();
    return (
        <div className="mt-5">
            <ButtonLink href={`/leases/${leaseId}/edit`} arrow>{t('esign.redo.action')}</ButtonLink>
            <p className="mt-2 max-w-2xl text-sm text-zinc-700">{t('esign.redo.body')}</p>
        </div>
    );
}

/** The landlord's own lease holds a wording the law forbids: what was read, and the ways on. */
export function LeaseBlocked({ leaseId, passages, review, isLandlord, redo, busy, replace, reload }: {
    leaseId: string; passages: ForbiddenPassage[]; review?: string | null; isLandlord: boolean; redo: boolean; busy: boolean;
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
        <section className="mb-8 rounded-[1.75rem] border border-rose-300 bg-rose-50 p-6">
            <h4 className="flex items-start gap-3 text-xl text-rose-900">
                <AlertTriangle className="mt-1 h-5 w-5 shrink-0" aria-hidden="true" />{t('esign.blocked.title')}
            </h4>
            <p className="mt-2 max-w-2xl text-[15px] text-zinc-700">{t(isLandlord ? 'esign.blocked.body' : 'esign.blocked.tenant')}</p>
            <ul className="mt-4 space-y-3">
                {passages.map((p, i) => (
                    <li key={i} className="border-l-2 border-rose-400 pl-4">
                        <p className="break-words italic text-zinc-700">« …{p.passage}… »</p>
                        <p className="mt-1 text-sm font-semibold text-zinc-950">{p.note}</p>
                    </li>
                ))}
            </ul>
            <p className="mt-4 max-w-2xl font-semibold text-rose-900">{t(isLandlord ? 'esign.blocked.risk' : 'esign.blocked.riskTenant')}</p>
            <a href={FORBIDDEN_LIST} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-zinc-950 underline underline-offset-4">{t('esign.blocked.official')}</a>
            <p className="text-sm text-zinc-600">{t('esign.blocked.notAdvice')}</p>
            {review && <p role="status" className="mt-4 font-semibold text-zinc-950">{t(`esign.blocked.review.${review}`)}</p>}
            {error && <p role="alert" className="mt-4 text-rose-700">{error}</p>}
            {redo && <RedoLease leaseId={leaseId} />}
            {isLandlord && (
                <div className="mt-5 flex flex-wrap gap-3">
                    <label className={buttonClasses(redo ? 'secondary' : 'primary', 'cursor-pointer focus-within:ring-2 focus-within:ring-gold')}>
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

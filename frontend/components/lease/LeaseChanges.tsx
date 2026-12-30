import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api';
import { apiErrorMessage } from '@/lib/apiError';
import { useLanguage } from '@/lib/LanguageContext';
import { Button, ButtonLink } from '@/components/ui/Button';

/** For the landlord, until both have signed: correct a lease written here, or cancel it. */
export function LeaseChanges({ leaseId, written, signed }: { leaseId: string; written: boolean; signed: boolean }) {
    const { t } = useLanguage();
    const router = useRouter();
    const [asking, setAsking] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const cancel = async () => {
        setBusy(true);
        setError('');
        try {
            const { data } = await apiClient.client.post(`/leases/${leaseId}/cancel`);
            router.push(`/applications/${data.application_id}/lease`);
        } catch (err) {
            setError(apiErrorMessage(err, t, t('leaseForm.cancel.failed')));
            setBusy(false);
        }
    };

    return (
        <section aria-labelledby="lease-changes" className="mt-10 rounded-[1.75rem] border border-dashed border-gold p-6">
            <h2 id="lease-changes" className="text-xl text-zinc-950">{t('leaseForm.cancel.title')}</h2>
            <p className="mt-1.5">{t(signed ? 'leaseForm.cancel.bodySigned' : 'leaseForm.cancel.body')}</p>
            {error && <p role="alert" className="mt-3 text-rose-700">{error}</p>}
            {asking ? (
                <div className="mt-4">
                    <p className="font-semibold text-zinc-950">{t('leaseForm.cancel.sure')}</p>
                    <div className="mt-3 flex flex-wrap gap-3">
                        <Button variant="dark" onClick={cancel} disabled={busy}>{t('leaseForm.cancel.yes')}</Button>
                        <Button variant="secondary" onClick={() => setAsking(false)} disabled={busy}>{t('leaseForm.cancel.no')}</Button>
                    </div>
                </div>
            ) : (
                <div className="mt-4 flex flex-wrap gap-3">
                    {written && <ButtonLink href={`/leases/${leaseId}/edit`} variant="secondary">{t('leaseForm.cancel.correct')}</ButtonLink>}
                    <Button variant="secondary" onClick={() => setAsking(true)}>{t('leaseForm.cancel.cancel')}</Button>
                </div>
            )}
        </section>
    );
}

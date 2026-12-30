import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api';
import { apiErrorMessage } from '@/lib/apiError';
import { useLanguage } from '@/lib/LanguageContext';
import { Button } from '@/components/ui/Button';
import { LeaseQuestion } from './LeaseQuestion';
import { LEASE_SECTIONS, withAnswer, type Answers } from './leaseFields';

const FIELDS = ['lease_type', 'start_date', 'rent', 'charges', 'deposit'];

/** For a landlord who already has a lease: note what was agreed, then add the PDF on the next page. */
export function OwnLease({ applicationId, answers: known }: { applicationId: string; answers: Answers }) {
    const { t } = useLanguage();
    const router = useRouter();
    const [answers, setAnswers] = useState<Answers>(known);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const create = async (e: React.FormEvent) => {
        e.preventDefault();
        setBusy(true);
        setError('');
        try {
            const { data } = await apiClient.client.post('/leases/create', {
                application_id: applicationId, lease_type: answers.lease_type, start_date: answers.start_date,
                rent_override: answers.rent, charges_override: answers.charges || 0, deposit_override: answers.deposit,
            });
            router.push(`/leases/${data.lease_id}/sign`);
        } catch (err: any) {
            const detail = err.response?.status < 500 && err.response?.data?.detail;
            setError(typeof detail === 'string' ? detail : apiErrorMessage(err, t, t('leaseForm.failed')));
            setBusy(false);
        }
    };

    return (
        <details className="rounded-[1.75rem] border border-dashed border-gold p-6">
            <summary className="min-h-11 cursor-pointer text-lg font-semibold text-zinc-950">{t('leaseForm.own.title')}</summary>
            <p className="mt-2">{t('leaseForm.own.body')}</p>
            <form onSubmit={create} className="mt-5 grid gap-5 sm:grid-cols-2">
                {LEASE_SECTIONS.flatMap((s) => s.fields).filter((f) => FIELDS.includes(f.name)).map((f) => {
                    const own = f.name === 'lease_type' ? { ...f, choices: [...f.choices!, 'mobilite'] } : { ...f, when: undefined };
                    return (
                        <LeaseQuestion key={f.name} field={own} idPrefix="own" value={answers[f.name]} wrong={false}
                            onChange={(v) => setAnswers((a) => withAnswer(a, f.name, v))} />
                    );
                })}
                {error && <p role="alert" className="text-rose-700 sm:col-span-2">{error}</p>}
                <div className="sm:col-span-2"><Button type="submit" variant="secondary" arrow disabled={busy}>{t('leaseForm.own.next')}</Button></div>
            </form>
        </details>
    );
}

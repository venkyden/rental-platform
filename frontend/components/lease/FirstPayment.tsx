import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { apiClient } from '@/lib/api';
import { apiErrorMessage } from '@/lib/apiError';
import { euros, longDate } from '@/lib/format';
import { errorCode, inputClass } from '@/lib/inventory';
import { useLanguage } from '@/lib/LanguageContext';

type Part = 'deposit' | 'rent';

interface Payment {
    your_party: 'landlord' | 'tenant';
    parts: { part: Part; amount: string | number; due: string | null; paid_at: string | null; received_at: string | null }[];
    bank: { iban: string; holder: string; name_matches: boolean; changed_at: string | null } | null;
    can_change: boolean;
    /** Over 60 days after the lease started: no account is given here any more. */
    closed?: boolean;
}

const CODES = new Set(['iban_wrong', 'holder_missing', 'payment_started', 'payment_closed', 'payment_no_bank', 'sign_code_not_sent', 'sign_code_expired', 'sign_code_wrong']);

/** What the student pays once both have signed, and to which account. The transfer is made outside Roomivo. */
export function FirstPayment({ leaseId }: { leaseId: string }) {
    const { t, language } = useLanguage();
    const path = `/leases/${leaseId}/first-payment`;
    const [payment, setPayment] = useState<Payment | null>(null);
    const [asking, setAsking] = useState<Part | null>(null);
    const [editing, setEditing] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const run = useCallback(async (action: () => Promise<void>) => {
        setBusy(true);
        setError('');
        try {
            await action();
        } catch (err) {
            const code = errorCode(err);
            setError(code && CODES.has(code) ? t(`payment.errors.${code}`) : apiErrorMessage(err, t, t('payment.errors.generic')));
        } finally {
            setBusy(false);
        }
    }, [t]);

    useEffect(() => {
        void run(async () => setPayment((await apiClient.client.get<Payment>(path)).data));
    }, [path, run]);

    if (!payment) return error ? <p role="alert" className="mt-6 text-sm font-semibold text-red-700">{error}</p> : null;

    const landlord = payment.your_party === 'landlord';
    const { bank } = payment;
    const finished = payment.parts.every((p) => p.received_at);
    const mark = (part: Part) => run(async () => {
        setPayment((await apiClient.client.post<Payment>(`${path}/${landlord ? 'received' : 'paid'}`, { part })).data);
        setAsking(null);
    });

    return (
        <Card className="mt-6">
            <h2 className="text-xl text-zinc-950">{t('payment.title')}</h2>
            <ul className="mt-4 divide-y divide-zinc-200">
                {payment.parts.map(({ part, amount, due, paid_at, received_at }) => (
                    <li key={part} className="py-4">
                        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                            <span className="font-semibold text-zinc-950">{t(`payment.${part}`)}</span>
                            <span className="text-lg font-semibold text-zinc-950">{euros(amount, language)}</span>
                        </div>
                        <p className="text-[15px] text-zinc-600">{due ? t('payment.dueOn', { date: longDate(due, language) }) : t('payment.dueNow')}</p>
                        {part === 'rent' && <p className="text-sm text-zinc-600">{t('payment.partMonth')}</p>}
                        <div className="mt-3 flex flex-wrap items-center gap-3">
                            {received_at ? <Chip tone="done">{t('payment.receivedOn', { date: longDate(received_at, language) })}</Chip>
                                : paid_at && <Chip>{t('payment.paidOn', { date: longDate(paid_at, language) })}</Chip>}
                            {!received_at && (landlord || (bank && !paid_at)) && (asking === part ? (
                                <>
                                    <span className="text-[15px] text-zinc-700">{t(landlord ? 'payment.sureReceived' : 'payment.surePaid')}</span>
                                    <Button variant="dark" onClick={() => mark(part)} disabled={busy}>{t('payment.yes')}</Button>
                                    <Button variant="secondary" onClick={() => setAsking(null)} disabled={busy}>{t('common.cancel')}</Button>
                                </>
                            ) : (
                                <Button variant="secondary" onClick={() => setAsking(part)} disabled={busy}>{t(landlord ? 'payment.received' : 'payment.paid')}</Button>
                            ))}
                        </div>
                    </li>
                ))}
            </ul>

            {bank && !editing && (
                <div className="mt-2 rounded-2xl border border-gold-line bg-gold-wash p-5">
                    <p className="text-sm text-zinc-700">{t('payment.holder')}</p>
                    <p className="break-words font-semibold text-zinc-950">{bank.holder}</p>
                    <p className="mt-3 text-sm text-zinc-700">{t('payment.iban')}</p>
                    <p className="break-words font-semibold tracking-wide text-zinc-950">
                        {landlord ? t('payment.endsWith', { figures: bank.iban }) : bank.iban.replace(/(.{4})(?=.)/g, '$1 ')}
                    </p>
                    {bank.changed_at && !landlord && <p className="mt-3 text-[15px] font-semibold text-zinc-950">{t('payment.changed', { date: longDate(bank.changed_at, language) })}</p>}
                </div>
            )}
            {bank && !bank.name_matches && !editing && (
                <p role="alert" className="mt-4 flex items-start gap-3 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-[15px] text-rose-900">
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />{t(landlord ? 'payment.otherNameLandlord' : 'payment.otherName')}
                </p>
            )}
            {!bank && !landlord && !finished && !payment.closed && <p className="mt-2 text-[15px] text-zinc-700">{t('payment.waiting')}</p>}
            {payment.can_change && (!bank || editing) && (
                <BankForm path={path} busy={busy} run={run} saved={(next) => { setPayment(next); setEditing(false); }} />
            )}
            {payment.can_change && bank && !editing && <Button variant="secondary" className="mt-4" onClick={() => setEditing(true)}>{t('payment.change')}</Button>}

            {error && <p role="alert" className="mt-4 text-sm font-semibold text-red-700">{error}</p>}
            {!finished && <p className="mt-5 max-w-[36rem] text-sm text-zinc-600">{t(landlord ? 'payment.limitsLandlord' : 'payment.limits')}</p>}
            {landlord && <p className="mt-2 max-w-[36rem] text-sm text-zinc-600">{t('payment.receipt')}</p>}
        </Card>
    );
}

function BankForm({ path, busy, run, saved }: {
    path: string; busy: boolean; run: (action: () => Promise<void>) => Promise<void>; saved: (payment: Payment) => void;
}) {
    const { t } = useLanguage();
    const [iban, setIban] = useState('');
    const [holder, setHolder] = useState('');
    const [code, setCode] = useState('');
    const [codeSent, setCodeSent] = useState(false);

    const submit = (e: FormEvent) => {
        e.preventDefault();
        void run(async () => {
            if (codeSent) return saved((await apiClient.client.put<Payment>(path, { iban, holder, code })).data);
            await apiClient.client.post(`${path}/code`, { iban, holder });
            setCodeSent(true);
        });
    };
    /** The code only confirms the account it was sent for. */
    const edit = (set: (value: string) => void) => (value: string) => {
        set(value);
        setCodeSent(false);
        setCode('');
    };
    const field = (label: string, value: string, set: (value: string) => void, more = {}) => (
        <label className="block text-sm font-semibold text-zinc-800">
            {label}
            <input value={value} onChange={(e) => set(e.target.value)} className={`${inputClass} mt-1.5 block font-normal`} {...more} />
        </label>
    );

    return (
        <form onSubmit={submit} className="mt-4 max-w-md space-y-4 border-t border-zinc-200 pt-5">
            <p className="text-[15px] text-zinc-700">{t('payment.ask')}</p>
            {field(t('payment.holder'), holder, edit(setHolder), { maxLength: 120, autoComplete: 'off' })}
            {field(t('payment.iban'), iban, edit(setIban), { maxLength: 60, autoComplete: 'off', spellCheck: false })}
            {codeSent && field(t('payment.code'), code, (v) => setCode(v.replace(/\D/g, '')), { maxLength: 6, inputMode: 'numeric', autoComplete: 'one-time-code', placeholder: '123456' })}
            <Button type="submit" disabled={busy || !iban.trim() || !holder.trim() || (codeSent && code.length !== 6)}>
                {t(codeSent ? 'payment.confirm' : 'payment.askCode')}
            </Button>
        </form>
    );
}

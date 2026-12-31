'use client';

import { useId, useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { apiErrorMessage } from '@/lib/apiError';
import { useLanguage } from '@/lib/LanguageContext';

interface Props {
    label: string;
    hint: string;
    ready?: boolean;
    children?: ReactNode;
    onSubmit: (reason: string) => Promise<unknown>;
}

/** An act on someone's account or listing: opened first, then confirmed with a written reason. */
export default function ReasonForm({ label, hint, ready = true, children, onSubmit }: Props) {
    const { t } = useLanguage();
    const id = useId();
    const [open, setOpen] = useState(false);
    const [reason, setReason] = useState('');
    const [busy, setBusy] = useState(false);
    const [problem, setProblem] = useState('');

    if (!open) return <Button variant="secondary" className="mt-4" onClick={() => setOpen(true)}>{label}</Button>;

    const confirm = async () => {
        setBusy(true);
        setProblem('');
        try {
            await onSubmit(reason.trim());
            setOpen(false);
            setReason('');
        } catch (err) {
            setProblem(apiErrorMessage(err, t, t('admin.failed')));
        } finally {
            setBusy(false);
        }
    };
    return (
        <div className="mt-4 space-y-3 border-t border-zinc-200 pt-4">
            {children}
            <label htmlFor={id} className="block text-sm font-semibold">{hint}</label>
            <textarea id={id} rows={3} maxLength={3000} value={reason} onChange={(e) => setReason(e.target.value)}
                className="w-full !rounded-2xl border border-zinc-300 px-4 py-3" />
            {problem && <p role="alert" className="text-sm text-rose-700">{problem}</p>}
            <div className="flex flex-wrap gap-3">
                <Button variant="dark" disabled={busy || !ready || reason.trim().length < 20} onClick={confirm}>{label}</Button>
                <Button variant="secondary" disabled={busy} onClick={() => setOpen(false)}>{t('admin.cancel')}</Button>
            </div>
        </div>
    );
}

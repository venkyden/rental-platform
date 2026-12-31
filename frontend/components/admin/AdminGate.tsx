'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import useSWR from 'swr';
import PremiumLayout from '@/components/PremiumLayout';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { apiClient } from '@/lib/api';
import { apiErrorMessage } from '@/lib/apiError';
import { useAuth } from '@/lib/useAuth';
import { useLanguage } from '@/lib/LanguageContext';

export const read = (url: string) => apiClient.client.get(url).then((r) => r.data);

/** Asks for the emailed code. The server refuses an admin account everything until it is typed. */
export default function AdminGate({ children }: { children: ReactNode }) {
    const { user } = useAuth();
    const { t } = useLanguage();
    const { data, error, mutate } = useSWR<{ open: boolean }>(user ? '/admin/access' : null, read);
    const [sent, setSent] = useState(false);
    const [code, setCode] = useState('');
    const [busy, setBusy] = useState(false);
    const [problem, setProblem] = useState('');

    // Signed out, or not an admin: the page itself says so.
    if (!user || error || data?.open) return children;
    if (!data) return null;

    const attempt = async (action: () => Promise<unknown>) => {
        setBusy(true);
        setProblem('');
        try {
            await action();
        } catch (err: any) {
            const known = ['admin_code_wrong', 'admin_code_not_sent'].includes(err.response?.data?.detail);
            setProblem(known ? t(`admin.gate.${err.response.data.detail}`) : apiErrorMessage(err, t, t('admin.failed')));
        } finally {
            setBusy(false);
        }
    };
    const send = () => attempt(async () => {
        await apiClient.client.post('/admin/access/code');
        setSent(true);
    });
    const open = (event: FormEvent) => {
        event.preventDefault();
        void attempt(async () => {
            await apiClient.client.post('/admin/access', { code });
            await mutate({ open: true });
        });
    };

    return (
        <PremiumLayout withNavbar={true}>
            <div className="mx-auto max-w-xl space-y-6">
                <PageHeader title={t('admin.gate.title')} subtitle={t('admin.gate.intro', { email: user.email })} />
                <Card>
                    {sent && (
                        <form onSubmit={open} className="mb-4 space-y-3">
                            <label htmlFor="admin-code" className="block font-semibold">{t('admin.gate.code')}</label>
                            <input id="admin-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code}
                                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                                className="w-full !rounded-2xl border border-zinc-300 px-4 py-3 text-xl tracking-[0.3em]" />
                            <Button type="submit" disabled={busy || code.length !== 6}>{t('admin.gate.open')}</Button>
                        </form>
                    )}
                    <Button variant={sent ? 'secondary' : 'primary'} disabled={busy} onClick={send}>
                        {t(sent ? 'admin.gate.again' : 'admin.gate.send')}
                    </Button>
                    {problem && <p role="alert" className="mt-3 text-sm text-rose-700">{problem}</p>}
                </Card>
            </div>
        </PremiumLayout>
    );
}

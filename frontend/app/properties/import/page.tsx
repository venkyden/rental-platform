'use client';

import { useState } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import PremiumLayout from '@/components/PremiumLayout';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { apiClient } from '@/lib/api';
import { downloadFile } from '@/lib/downloadPdf';
import { useLanguage } from '@/lib/LanguageContext';

const MAX_HOMES = 200;
const SHOWN = 50;
const FILE_ERRORS = ['unreadable', 'columns', 'empty', 'too_many', 'too_heavy'];
interface Refusal { code: string; columns?: string[]; problems?: { line: number; column: string; problem: string }[] }

/** An agency adds or updates many homes at once from a spreadsheet. New ones are drafts. */
export default function ImportHomesPage() {
    const { t } = useLanguage();
    const [file, setFile] = useState<File | null>(null);
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState<{ added: number; updated: number } | null>(null);
    const [refusal, setRefusal] = useState<Refusal | null>(null);

    const run = async (request: () => Promise<void>) => {
        setBusy(true);
        setRefusal(null);
        setDone(null);
        try {
            await request();
        } catch (err: any) {
            const detail = err.response?.data?.detail;
            setRefusal(detail?.code ? detail : { code: 'failed' });
        } finally {
            setBusy(false);
        }
    };

    const model = () => run(async () => { await downloadFile('/agencies/homes/model', 'roomivo-logements.csv', 'text/csv'); });
    const send = (e: React.FormEvent) => {
        e.preventDefault();
        run(async () => {
            const body = new FormData();
            body.append('file', file!);
            const { data } = await apiClient.client.post('/agencies/homes', body);
            setDone(data);
        });
    };

    const problems = refusal?.problems ?? [];
    const agencyRefused = !!refusal?.code.startsWith('agency_');
    return (
        <ProtectedRoute>
            <PremiumLayout withNavbar={true}>
                <div className="mx-auto max-w-3xl space-y-8">
                    <PageHeader title={t('agency.import.title')} subtitle={t('agency.import.intro')} />
                    <Card>
                        <h2 className="text-2xl text-zinc-950">{t('agency.import.stepModel')}</h2>
                        <p className="mt-2">{t('agency.import.modelHelp', { max: MAX_HOMES })}</p>
                        <Button variant="secondary" className="mt-4" onClick={model} disabled={busy}>{t('agency.import.download')}</Button>
                    </Card>
                    <Card>
                        <h2 className="text-2xl text-zinc-950">{t('agency.import.stepSend')}</h2>
                        <form onSubmit={send} className="mt-2">
                            <p id="file-help">{t('agency.import.sendHelp')}</p>
                            <label htmlFor="homes-file" className="mt-4 block font-semibold text-zinc-950">{t('agency.import.choose')}</label>
                            {/* Emptied on click, so the same file can be chosen again once corrected. */}
                            <input id="homes-file" type="file" accept=".csv,text/csv" required aria-describedby="file-help"
                                onClick={(e) => { e.currentTarget.value = ''; setFile(null); }}
                                onChange={(e) => { setFile(e.target.files?.[0] ?? null); setRefusal(null); setDone(null); }}
                                className="mt-2 block w-full file:mr-4 file:min-h-11 file:cursor-pointer file:rounded-full file:border file:border-solid file:border-zinc-300 file:bg-white file:px-5 file:font-semibold" />
                            <Button type="submit" arrow className="mt-5" disabled={busy || !file}>{t(busy ? 'agency.import.sending' : 'agency.import.send')}</Button>
                        </form>
                    </Card>
                    {done && (
                        <Card tone="wash" role="status">
                            {done.added > 0 && <p className="font-semibold text-zinc-950">{t('agency.import.added', { count: done.added })}</p>}
                            {done.updated > 0 && <p className="font-semibold text-zinc-950">{t('agency.import.updated', { count: done.updated })}</p>}
                            {!done.added && !done.updated && <p className="font-semibold text-zinc-950">{t('agency.import.nothingNew')}</p>}
                            <ButtonLink href="/properties" className="mt-4" arrow>{t('agency.import.see')}</ButtonLink>
                        </Card>
                    )}
                    {refusal && (
                        <div role="alert" className="rounded-[1.75rem] border border-rose-300 bg-rose-50 p-6 text-rose-900">
                            <p className="font-semibold">
                                {agencyRefused ? t(`agency.errors.${refusal.code}`)
                                    : refusal.code === 'lines' ? t('agency.import.nothingAdded')
                                        : t(`agency.import.errors.${FILE_ERRORS.includes(refusal.code) ? refusal.code : 'failed'}`,
                                            { columns: refusal.columns?.join(', ') ?? '', max: MAX_HOMES })}
                            </p>
                            {agencyRefused && <ButtonLink href="/verification" variant="secondary" className="mt-4">{t('agency.import.check')}</ButtonLink>}
                            {problems.length > 0 && (
                                <ul className="mt-3 list-disc space-y-1 pl-5">
                                    {problems.slice(0, SHOWN).map((p) => (
                                        <li key={`${p.line}-${p.column}-${p.problem}`}>
                                            {t('agency.import.line', { line: p.line, column: p.column, problem: t(`agency.import.problems.${p.problem}`) })}
                                        </li>
                                    ))}
                                </ul>
                            )}
                            {problems.length > SHOWN && <p className="mt-3">{t('agency.import.more', { count: problems.length - SHOWN })}</p>}
                        </div>
                    )}
                </div>
            </PremiumLayout>
        </ProtectedRoute>
    );
}

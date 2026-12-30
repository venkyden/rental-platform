'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { apiClient } from '@/lib/api';
import { downloadPdf } from '@/lib/downloadPdf';
import { inputClass, inventoryError, type Inventory } from '@/lib/inventory';
import { useLanguage } from '@/lib/LanguageContext';

const ADDITION_DAYS = 10; // routers/inventory_signing.py

/** The signed copy and, for a move-in, what the tenant can still ask to add. */
export function InventoryDone({ report, onChange }: { report: Inventory; onChange: (report: Inventory) => void }) {
    const { t, language } = useLanguage();
    const [text, setText] = useState('');
    const [heating, setHeating] = useState(false);
    const [reasons, setReasons] = useState<Record<string, string>>({});
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const path = `/inventory/${report.id}`;
    const day = (iso: string) => new Date(iso).toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' });
    const lastDay = report.completed_at ? new Date(new Date(report.completed_at).getTime() + ADDITION_DAYS * 86_400_000).toISOString() : '';

    const run = async (action: () => Promise<unknown>) => {
        setBusy(true);
        setError('');
        try {
            await action();
        } catch (err) {
            setError(inventoryError(err, t));
        } finally {
            setBusy(false);
        }
    };
    const post = (to: string, body: object) => run(async () => {
        onChange((await apiClient.client.post<Inventory>(`${path}${to}`, body)).data);
        setText('');
        setHeating(false);
    });
    const file = t(`inventory.${report.type}.file`);
    const tenant = report.your_party === 'tenant';

    return (
        <div className="space-y-5">
            <Card>
                <h2 className="text-[1.4rem] text-zinc-950">{t('inventory.done.title')}</h2>
                <p className="mt-2 max-w-[36rem] text-[15px] text-zinc-600">{t(`inventory.${report.type}.done`)}</p>
                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2">
                    <Button onClick={() => run(() => downloadPdf(`${path}/document.pdf`, `${file}.pdf`))} disabled={busy}>{t('inventory.done.download')}</Button>
                    <button type="button" disabled={busy} onClick={() => run(() => downloadPdf(`${path}/document.pdf?original=true`, `${file}-original.pdf`))} className="min-h-11 text-left text-sm font-semibold text-zinc-600 underline hover:text-zinc-950">
                        {t('inventory.done.original')}
                    </button>
                </div>
            </Card>

            {report.type === 'move_in' && (tenant || report.additions.length > 0) && (
                <Card>
                    <h2 className="text-[1.4rem] text-zinc-950">{t('inventory.additions.title')}</h2>
                    {tenant && <p className="mt-2 max-w-[36rem] text-[15px] text-zinc-600">{t('inventory.additions.why', { date: lastDay && day(lastDay) })}</p>}
                    <ul>
                        {report.additions.map((asked) => (
                            <li key={asked.id} className="mt-4 border-t border-zinc-200 pt-4">
                                <p className="text-sm text-zinc-600">{day(asked.asked_at)}{asked.heating && ` · ${t('inventory.additions.heatingShort')}`}</p>
                                <p className="mt-1 whitespace-pre-line break-words text-[15px] text-zinc-950">{asked.text}</p>
                                <div className="mt-2">
                                    <Chip tone={asked.accepted ? 'done' : asked.accepted === null ? 'todo' : 'plain'}>
                                        {t(`inventory.additions.${asked.accepted === null ? 'waiting' : asked.accepted ? 'accepted' : 'refused'}`)}
                                    </Chip>
                                </div>
                                {asked.reason && <p className="mt-2 text-[15px] text-zinc-700">{asked.reason}</p>}
                                {tenant && asked.accepted === false && <p className="mt-2 text-sm text-zinc-600">{t('inventory.additions.conciliation')}</p>}
                                {!tenant && asked.accepted === null && (
                                    <div className="mt-3 space-y-3">
                                        <input value={reasons[asked.id] ?? ''} maxLength={1000} onChange={(e) => setReasons({ ...reasons, [asked.id]: e.target.value })} placeholder={t('inventory.additions.reason')} aria-label={t('inventory.additions.reason')} className={inputClass} />
                                        <div className="flex flex-wrap gap-3">
                                            <Button onClick={() => post(`/additions/${asked.id}/answer`, { accepted: true, reason: reasons[asked.id] ?? '' })} disabled={busy}>{t('inventory.additions.accept')}</Button>
                                            <Button variant="secondary" onClick={() => post(`/additions/${asked.id}/answer`, { accepted: false, reason: reasons[asked.id] ?? '' })} disabled={busy}>{t('inventory.additions.refuse')}</Button>
                                        </div>
                                    </div>
                                )}
                            </li>
                        ))}
                    </ul>
                    {tenant && (
                        <form className="mt-5 space-y-3 border-t border-zinc-200 pt-5" onSubmit={(e) => { e.preventDefault(); post('/additions', { text, heating }); }}>
                            <label className="block text-sm font-semibold text-zinc-800">
                                {t('inventory.additions.what')}
                                <textarea value={text} rows={3} maxLength={1000} onChange={(e) => setText(e.target.value)} placeholder={t('inventory.additions.example')} className={`${inputClass} mt-1.5 font-normal`} />
                            </label>
                            <label className="flex min-h-11 items-center gap-3 text-[15px] text-zinc-800">
                                <input type="checkbox" checked={heating} onChange={(e) => setHeating(e.target.checked)} className="h-5 w-5" />
                                {t('inventory.additions.heating')}
                            </label>
                            <Button type="submit" disabled={busy || text.trim().length < 5}>{t('inventory.additions.send')}</Button>
                        </form>
                    )}
                </Card>
            )}
            {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
        </div>
    );
}

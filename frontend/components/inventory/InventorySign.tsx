'use client';

import { useState } from 'react';
import { TallLink } from '@/components/tenant/TallLink';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { apiClient } from '@/lib/api';
import { downloadPdf, sha256Hex } from '@/lib/downloadPdf';
import { errorCode, inputClass, inventoryError, type Inventory } from '@/lib/inventory';
import { useLanguage } from '@/lib/LanguageContext';

/** Read the file, ask for the code, sign: each from their own account. */
export function InventorySign({ report, onChange, reload }: { report: Inventory; onChange: (report: Inventory) => void; reload: () => Promise<void> }) {
    const { t } = useLanguage();
    const [readHash, setReadHash] = useState('');
    const [consent, setConsent] = useState(false);
    const [codeSent, setCodeSent] = useState(false);
    const [code, setCode] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const path = `/inventory/${report.id}`;
    const signed = report.signed_parties.includes(report.your_party);
    const identityNeeded = error === t('inventory.errors.inventory_identity_needed');

    const run = async (action: () => Promise<void>) => {
        setBusy(true);
        setError('');
        try {
            await action();
        } catch (err) {
            setError(inventoryError(err, t));
            if (['inventory_changed', 'inventory_signed'].includes(errorCode(err) ?? '')) {
                setReadHash('');
                setCodeSent(false);
                setCode('');
                await reload();
            }
        } finally {
            setBusy(false);
        }
    };
    const read = () => run(async () => setReadHash(await sha256Hex(await downloadPdf(`${path}/document.pdf`, `${t(`inventory.${report.type}.file`)}.pdf`))));
    const sendCode = () => run(async () => {
        await apiClient.client.post(`${path}/sign-code`, { document_hash: readHash });
        setCodeSent(true);
    });
    const sign = () => run(async () => onChange((await apiClient.client.post<Inventory>(`${path}/sign`, { document_hash: readHash, code, consent })).data));
    const reopen = () => run(async () => onChange((await apiClient.client.post<Inventory>(`${path}/reopen`)).data));

    return (
        <div className="space-y-5">
            <Card>
                <h2 className="text-[1.4rem] text-zinc-950">{t(signed ? 'inventory.sign.waiting' : 'inventory.sign.title')}</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                    {(['landlord', 'tenant'] as const).map((party) => {
                        const has = report.signed_parties.includes(party);
                        return <Chip key={party} tone={has ? 'done' : 'todo'}>{t(has ? 'inventory.sign.hasSigned' : 'inventory.sign.hasNot', { name: report.names[party] ?? '' })}</Chip>;
                    })}
                </div>
                <p className="mt-4 max-w-[36rem] text-[15px] text-zinc-600">{t(signed ? 'inventory.sign.waitingWhy' : 'inventory.sign.why')}</p>
                <Button variant={signed || readHash ? 'secondary' : 'primary'} className="mt-5" onClick={read} disabled={busy}>{t('inventory.sign.read')}</Button>

                {!signed && readHash && (
                    <div className="mt-6 space-y-4 border-t border-zinc-200 pt-5">
                        <label className="flex items-start gap-3 text-[15px] text-zinc-800">
                            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 h-5 w-5 shrink-0" />
                            {t('inventory.sign.consent')}
                        </label>
                        {codeSent && (
                            <label className="block text-sm font-semibold text-zinc-800">
                                {t('inventory.sign.code')}
                                <input
                                    inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} placeholder="123456"
                                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} className={`${inputClass} mt-1.5 block !w-40 font-normal tracking-widest`}
                                />
                                <span className="mt-1.5 block font-normal text-zinc-600">{t('inventory.sign.codeSent')}</span>
                            </label>
                        )}
                        <div className="flex flex-wrap gap-3">
                            {codeSent && <Button variant="dark" onClick={sign} disabled={busy || !consent || code.length !== 6}>{t('inventory.sign.action')}</Button>}
                            <Button variant={codeSent ? 'secondary' : 'primary'} onClick={sendCode} disabled={busy || !consent}>{t(codeSent ? 'inventory.sign.newCode' : 'inventory.sign.askCode')}</Button>
                        </div>
                    </div>
                )}
                {error && (
                    <p role="alert" className="mt-4 text-sm font-semibold text-red-700">
                        {error} {identityNeeded && <TallLink href="/verify/identity">{t('inventory.sign.checkIdentity')}</TallLink>}
                    </p>
                )}
            </Card>
            <Card tone="wash">
                <h2 className="text-lg font-bold text-zinc-950">{t('inventory.reopen.title')}</h2>
                <p className="mt-1 max-w-[36rem] text-[15px] text-zinc-700">{t(report.signed_parties.length ? 'inventory.reopen.whySigned' : 'inventory.reopen.why')}</p>
                <Button variant="secondary" className="mt-4" onClick={reopen} disabled={busy}>{t('inventory.reopen.action')}</Button>
            </Card>
        </div>
    );
}

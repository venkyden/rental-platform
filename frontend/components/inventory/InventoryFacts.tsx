'use client';

import { Trash2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { inputClass, METERS, type Inventory, type InventoryDetails } from '@/lib/inventory';
import { useLanguage } from '@/lib/LanguageContext';

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
    <label className="block text-sm font-semibold text-zinc-800">{label}<span className="mt-1.5 block font-normal">{children}</span></label>
);

/** The date, the addresses, the meters and the keys: what the law asks for besides the rooms. */
export function InventoryFacts({ report, details, change }: { report: Inventory; details: InventoryDetails; change: (fields: Partial<InventoryDetails>) => void }) {
    const { t } = useLanguage();
    const leaving = report.type === 'move_out';
    const before = report.entry_details;
    const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });

    const setMeter = (at: number, fields: object) => change({ meters: details.meters.map((m, i) => (i === at ? { ...m, ...fields } : m)) });
    const setKey = (at: number, fields: object) => change({ keys: details.keys.map((k, i) => (i === at ? { ...k, ...fields } : k)) });
    const removeButton = (label: string, onClick: () => void) => (
        <button type="button" onClick={onClick} aria-label={label} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-zinc-500 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">
            <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
    );

    return (
        <>
            <Card className="space-y-4">
                <h2 className="text-[1.4rem] text-zinc-950">{t('inventory.facts.title')}</h2>
                <p className="text-[15px] text-zinc-600">{t('inventory.facts.people', { landlord: report.names.landlord ?? '', tenant: report.names.tenant ?? '' })}</p>
                <Field label={t('inventory.facts.visitDate')}>
                    <input type="date" max={today} value={details.visit_date ?? ''} onChange={(e) => change({ visit_date: e.target.value || null })} className={inputClass} />
                </Field>
                <Field label={t('inventory.facts.landlordAddress')}>
                    <input value={details.landlord_address} maxLength={300} onChange={(e) => change({ landlord_address: e.target.value })} className={inputClass} />
                </Field>
                {leaving && (
                    <>
                        <Field label={t('inventory.facts.newAddress')}>
                            <input value={details.tenant_new_address} maxLength={300} onChange={(e) => change({ tenant_new_address: e.target.value })} className={inputClass} />
                        </Field>
                        <Field label={t('inventory.facts.entryDate')}>
                            <input type="date" max={today} value={details.entry_date ?? ''} onChange={(e) => change({ entry_date: e.target.value || null })} className={inputClass} />
                        </Field>
                    </>
                )}
                <Field label={t('inventory.facts.representative')}>
                    <input value={details.representative} maxLength={300} onChange={(e) => change({ representative: e.target.value })} className={inputClass} />
                </Field>
            </Card>

            <Card className="space-y-4">
                <h2 className="text-[1.4rem] text-zinc-950">{t('inventory.meters.title')}</h2>
                <p className="text-[15px] text-zinc-600">{t('inventory.meters.why')}</p>
                {!details.no_meters && details.meters.map((meter, i) => {
                    const name = `${t(`inventory.meters.${meter.kind}`)} ${i + 1}`;
                    const was = before?.meters.find((m) => m.kind === meter.kind && m.number === meter.number);
                    return (
                        <div key={i} className="border-t border-zinc-200 pt-4">
                            <div className="flex gap-2">
                                <select value={meter.kind} aria-label={t('inventory.meters.kind', { n: i + 1 })} onChange={(e) => setMeter(i, { kind: e.target.value })} className={inputClass}>
                                    {METERS.map((kind) => <option key={kind} value={kind}>{t(`inventory.meters.${kind}`)}</option>)}
                                </select>
                                {removeButton(t('inventory.meters.remove', { name }), () => change({ meters: details.meters.filter((_, at) => at !== i) }))}
                            </div>
                            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                                <input value={meter.reading} maxLength={120} placeholder={t('inventory.meters.reading')} aria-label={`${t('inventory.meters.reading')} · ${name}`} onChange={(e) => setMeter(i, { reading: e.target.value })} className={inputClass} />
                                <input value={meter.number} maxLength={120} placeholder={t('inventory.meters.number')} aria-label={`${t('inventory.meters.number')} · ${name}`} onChange={(e) => setMeter(i, { number: e.target.value })} className={inputClass} />
                            </div>
                            {was && <p className="mt-2 text-sm text-zinc-600">{t('inventory.room.atEntry', { state: was.reading })}</p>}
                        </div>
                    );
                })}
                {!details.no_meters && details.meters.length < 10 && (
                    <Button variant="secondary" onClick={() => change({ meters: [...details.meters, { kind: 'electricity', number: '', reading: '' }] })}>{t('inventory.meters.add')}</Button>
                )}
                <label className="flex min-h-11 items-center gap-3 text-[15px] text-zinc-800">
                    <input type="checkbox" checked={details.no_meters} onChange={(e) => change({ no_meters: e.target.checked })} className="h-5 w-5" />
                    {t('inventory.meters.none')}
                </label>
            </Card>

            <Card className="space-y-4">
                <h2 className="text-[1.4rem] text-zinc-950">{t(leaving ? 'inventory.keys.back' : 'inventory.keys.title')}</h2>
                {details.keys.map((key, i) => {
                    const was = before?.keys.find((k) => k.what === key.what);
                    return (
                        <div key={i} className="border-t border-zinc-200 pt-4">
                            <div className="flex gap-2">
                                <input value={key.what} maxLength={120} placeholder={t('inventory.keys.what')} aria-label={t('inventory.keys.whatN', { n: i + 1 })} onChange={(e) => setKey(i, { what: e.target.value })} className={inputClass} />
                                <input
                                    type="number" inputMode="numeric" min={0} max={99} value={key.count ?? ''} placeholder={t('inventory.keys.count')} aria-label={t('inventory.keys.countN', { n: i + 1 })}
                                    onChange={(e) => setKey(i, { count: e.target.value === '' ? null : Math.min(99, Math.max(0, Math.trunc(Number(e.target.value)))) })} className={`${inputClass} !w-24 shrink-0`}
                                />
                                {removeButton(t('inventory.keys.remove', { n: i + 1 }), () => change({ keys: details.keys.filter((_, at) => at !== i) }))}
                            </div>
                            {was && <p className="mt-2 text-sm text-zinc-600">{t('inventory.room.atEntry', { state: String(was.count ?? '') })}</p>}
                        </div>
                    );
                })}
                {details.keys.length < 20 && (
                    <Button variant="secondary" onClick={() => change({ keys: [...details.keys, { what: '', count: null }] })}>{t('inventory.keys.add')}</Button>
                )}
            </Card>
        </>
    );
}

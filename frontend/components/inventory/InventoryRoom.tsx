'use client';

import { useState } from 'react';
import { Camera, Trash2 } from 'lucide-react';
import { InventoryPhoto } from '@/components/inventory/InventoryPhoto';
import { Button } from '@/components/ui/Button';
import { CONDITIONS, inputClass, type Condition, type InventoryLine } from '@/lib/inventory';
import { useLanguage } from '@/lib/LanguageContext';

interface RoomProps {
    reportId: string;
    room: string;
    lines: InventoryLine[];
    open: boolean;
    nameOf: (key: string) => string;
    change: (id: string, fields: Partial<InventoryLine>) => void;
    add: (room: string, name: string) => void;
    remove: (ids: string[]) => void;
    addPhotos: (id: string, files: File[]) => Promise<void>;
    deletePhoto: (id: string, photo: string) => void;
}

const SURFACES = ['floor', 'walls', 'ceiling'];

/** One room: every line needs a state; a note and photos where there is something to say. */
export function InventoryRoom({ reportId, room, lines, open, nameOf, change, add, remove, addPhotos, deletePhoto }: RoomProps) {
    const { t } = useLanguage();
    const [extra, setExtra] = useState('');
    const [sending, setSending] = useState('');
    const left = lines.filter((line) => !line.condition).length;
    const name = nameOf(room);
    const fromEntry = lines.some((line) => line.entry);

    const send = async (id: string, files: File[]) => {
        setSending(id);
        await addPhotos(id, files);
        setSending('');
    };

    return (
        <details open={open} className="rounded-[1.75rem] border border-zinc-200 bg-white">
            <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-3 px-5 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold sm:px-6">
                <h3 className="text-lg font-bold text-zinc-950">{name}</h3>
                <span className="text-sm text-zinc-600">{left ? t('inventory.room.left', { count: left }) : t('inventory.room.done')}</span>
            </summary>
            <div className="px-5 pb-5 sm:px-6">
                {left > 0 && (
                    <Button variant="secondary" className="mb-2 w-full sm:w-auto" onClick={() => lines.filter((l) => !l.condition).forEach((l) => change(l.id, { condition: 'good' }))}>
                        {t('inventory.room.restGood')}
                    </Button>
                )}
                <ul>
                    {lines.map((line) => {
                        const label = nameOf(line.name);
                        const what = `${name}, ${label}`;
                        return (
                            <li key={line.id} className="space-y-2 border-t border-zinc-200 py-4">
                                <div className="flex items-start justify-between gap-2">
                                    <p className="pt-2 text-[15px] font-semibold text-zinc-950">{label}</p>
                                    {!line.entry && (
                                        <button
                                            type="button" onClick={() => remove([line.id])} aria-label={t('inventory.room.remove', { what })}
                                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-zinc-500 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                                        >
                                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                                        </button>
                                    )}
                                </div>
                                {line.entry && (
                                    <p className="text-sm text-zinc-600">
                                        {t('inventory.room.atEntry', { state: t(`inventory.conditions.${line.entry.condition}`) })}
                                        {line.entry.quantity !== null && ` × ${line.entry.quantity}`}
                                        {line.entry.notes && ` · ${line.entry.notes}`}
                                    </p>
                                )}
                                <div className="flex flex-wrap gap-2 sm:flex-nowrap">
                                    <select
                                        value={line.condition ?? ''} aria-label={t('inventory.room.state', { what })}
                                        onChange={(e) => change(line.id, { condition: (e.target.value || null) as Condition | null })}
                                        className={`${inputClass} sm:!w-52 sm:shrink-0`}
                                    >
                                        <option value="">{t('inventory.conditions.none')}</option>
                                        {CONDITIONS.map((c) => <option key={c} value={c}>{t(`inventory.conditions.${c}`)}</option>)}
                                    </select>
                                    {line.countable && (
                                        <input
                                            type="number" inputMode="numeric" min={0} max={999} value={line.quantity ?? ''} aria-label={t('inventory.room.quantity', { what })}
                                            placeholder={t('inventory.room.quantityShort')}
                                            onChange={(e) => change(line.id, { quantity: e.target.value === '' ? null : Math.min(999, Math.max(0, Math.trunc(Number(e.target.value)))) })}
                                            className={`${inputClass} !w-24 shrink-0`}
                                        />
                                    )}
                                    <input
                                        value={line.notes} maxLength={1000} placeholder={t(SURFACES.includes(line.name) ? 'inventory.room.noteSurface' : 'inventory.room.note')} aria-label={t('inventory.room.noteOn', { what })}
                                        onChange={(e) => change(line.id, { notes: e.target.value })} className={`${inputClass} flex-1`}
                                    />
                                    <label className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-full border border-zinc-300 text-zinc-800 focus-within:ring-2 focus-within:ring-gold hover:border-gold">
                                        <Camera className={`h-5 w-5 ${sending === line.id ? 'animate-pulse' : ''}`} aria-hidden="true" />
                                        <input
                                            type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={Boolean(sending)}
                                            aria-label={t('inventory.photos.add', { what })}
                                            onChange={(e) => { const files = Array.from(e.target.files ?? []); e.target.value = ''; if (files.length) send(line.id, files); }}
                                        />
                                    </label>
                                </div>
                                {sending === line.id && <p role="status" className="text-sm text-zinc-600">{t('inventory.photos.sending')}</p>}
                                {line.photos.length > 0 && (
                                    <div className="flex flex-wrap gap-2">
                                        {line.photos.map((photo) => <InventoryPhoto key={photo} reportId={reportId} photoId={photo} label={what} onDelete={() => deletePhoto(line.id, photo)} />)}
                                    </div>
                                )}
                            </li>
                        );
                    })}
                </ul>
                <form
                    className="flex gap-2 border-t border-zinc-200 pt-4"
                    onSubmit={(e) => { e.preventDefault(); if (extra.trim()) { add(room, extra.trim()); setExtra(''); } }}
                >
                    <input value={extra} onChange={(e) => setExtra(e.target.value)} maxLength={120} placeholder={t('inventory.room.addWhat')} aria-label={t('inventory.room.addTo', { room: name })} className={inputClass} />
                    <Button type="submit" variant="secondary" disabled={!extra.trim()}>{t('inventory.add')}</Button>
                </form>
                {!fromEntry && (
                    <button type="button" onClick={() => remove(lines.map((l) => l.id))} className="mt-3 min-h-11 text-sm font-semibold text-zinc-600 underline hover:text-zinc-950">
                        {t('inventory.room.removeRoom', { room: name })}
                    </button>
                )}
            </div>
        </details>
    );
}

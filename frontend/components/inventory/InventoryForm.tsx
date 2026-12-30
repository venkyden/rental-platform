'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { InventoryFacts } from '@/components/inventory/InventoryFacts';
import { InventoryRoom } from '@/components/inventory/InventoryRoom';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { apiClient } from '@/lib/api';
import { errorCode, inputClass, inventoryError, type Inventory, type InventoryDetails, type InventoryLine } from '@/lib/inventory';
import { useLanguage } from '@/lib/LanguageContext';

const SAVE_AFTER_MS = 1200;
const NEW_ROOM = ['floor', 'walls', 'ceiling', 'doors_windows', 'electrics'];

/** Filled in while walking through the home, so it saves itself: nobody should lose a room to a lost signal. */
export function InventoryForm({ report, onReady, reload }: { report: Inventory; onReady: (report: Inventory) => void; reload: () => Promise<void> }) {
    const { t, language } = useLanguage();
    const [details, setDetails] = useState(report.details);
    const [items, setItems] = useState(report.items);
    const [state, setState] = useState<'saved' | 'saving' | 'unsaved' | 'failed'>('saved');
    const [error, setError] = useState('');
    const [problems, setProblems] = useState<string[]>([]);
    const [finishing, setFinishing] = useState(false);
    const [newRoom, setNewRoom] = useState('');

    const now = useRef({ details, items });
    const version = useRef(report.version);
    const dirty = useRef(false);
    const saving = useRef<Promise<boolean> | null>(null);

    /** Everything typed so far is on the server, or false. One save at a time. */
    const save = useCallback(async (): Promise<boolean> => {
        if (saving.current) await saving.current;
        if (!dirty.current) return true;
        dirty.current = false;
        setState('saving');
        const run = (async () => {
            try {
                const { data } = await apiClient.client.put<{ version: number }>(`/inventory/${report.id}`, {
                    version: version.current,
                    details: now.current.details,
                    items: now.current.items.map(({ id, room, name, condition, quantity, notes }) => ({ id, room, name, condition, quantity, notes })),
                });
                version.current = data.version;
                setState(dirty.current ? 'unsaved' : 'saved');
                setError('');
                return true;
            } catch (err) {
                dirty.current = true;
                setState('failed');
                setError(inventoryError(err, t));
                if (['inventory_changed', 'inventory_locked'].includes(errorCode(err) ?? '')) {
                    dirty.current = false;
                    toast(t('inventory.errors.inventory_changed'), { duration: 8000 });
                    await reload();
                }
                return false;
            } finally {
                saving.current = null;
            }
        })();
        saving.current = run;
        return run;
    }, [report.id, reload, t]);

    const changed = (next: { details: InventoryDetails; items: InventoryLine[] }) => {
        now.current = next;
        dirty.current = true;
        setDetails(next.details);
        setItems(next.items);
        setState('unsaved');
        setProblems([]);
    };
    const setLines = (update: (lines: InventoryLine[]) => InventoryLine[]) => changed({ ...now.current, items: update(now.current.items) });

    useEffect(() => {
        if (state !== 'unsaved' && state !== 'failed') return;
        const timer = setTimeout(save, state === 'failed' ? 10_000 : SAVE_AFTER_MS);
        return () => clearTimeout(timer);
    }, [state, details, items, save]);

    useEffect(() => {
        const warn = (e: BeforeUnloadEvent) => { if (dirty.current || saving.current) e.preventDefault(); };
        window.addEventListener('beforeunload', warn);
        return () => {
            window.removeEventListener('beforeunload', warn);
            if (dirty.current) save(); // left by a link inside the site
        };
    }, [save]);

    const nameOf = (key: string) => report.words[key]?.[language === 'fr' ? 'fr' : 'en'] ?? key;
    const line = (room: string, name: string): InventoryLine => ({
        id: crypto.randomUUID(), room, name, condition: null, quantity: null, notes: '', photos: [], countable: !NEW_ROOM.includes(name), entry: null,
    });

    /** Photos aren't part of the saved form: they change here and on the server at once. */
    const setPhotos = (id: string, update: (photos: string[]) => string[]) => {
        now.current = { ...now.current, items: now.current.items.map((l) => (l.id === id ? { ...l, photos: update(l.photos) } : l)) };
        setItems(now.current.items);
    };
    const addPhotos = async (id: string, files: File[]) => {
        if (!(await save())) return; // the line must exist before its photo
        setError('');
        for (const file of files) {
            const form = new FormData();
            form.append('file', file);
            try {
                const { data } = await apiClient.client.post<{ id: string }>(`/inventory/${report.id}/items/${id}/photos`, form);
                setPhotos(id, (photos) => [...photos, data.id]);
            } catch (err) {
                setError(inventoryError(err, t));
                return;
            }
        }
    };
    const deletePhoto = async (id: string, photo: string) => {
        try {
            await apiClient.client.delete(`/inventory/${report.id}/photos/${photo}`);
            setPhotos(id, (photos) => photos.filter((p) => p !== photo));
        } catch (err) {
            setError(inventoryError(err, t));
        }
    };

    const finish = async () => {
        setFinishing(true);
        setProblems([]);
        try {
            if (!(await save())) return;
            onReady((await apiClient.client.post<Inventory>(`/inventory/${report.id}/finish`)).data);
        } catch (err) {
            const missing = (err as { response?: { data?: { detail?: { problems?: string[] } } } }).response?.data?.detail?.problems;
            if (missing) setProblems(missing);
            else setError(inventoryError(err, t));
        } finally {
            setFinishing(false);
        }
    };

    const rooms = [...new Set(items.map((l) => l.room))];
    const left = items.filter((l) => !l.condition).length;

    return (
        <div className="space-y-5 pb-24">
            <Card tone="wash">
                <p className="text-[15px] leading-relaxed text-zinc-800">{t(`inventory.${report.type}.how`)}</p>
            </Card>
            <InventoryFacts report={report} details={details} change={(fields) => changed({ ...now.current, details: { ...now.current.details, ...fields } })} />
            <h2 className="pt-2 text-[1.6rem] text-zinc-950">{t('inventory.rooms.title')}</h2>
            {rooms.map((room, i) => (
                <InventoryRoom
                    key={room} reportId={report.id} room={room} lines={items.filter((l) => l.room === room)} open={i === 0} nameOf={nameOf}
                    change={(id, fields) => setLines((lines) => lines.map((l) => (l.id === id ? { ...l, ...fields } : l)))}
                    add={(where, name) => setLines((lines) => [...lines, line(where, name)])}
                    remove={(ids) => setLines((lines) => lines.filter((l) => !ids.includes(l.id)))}
                    addPhotos={addPhotos} deletePhoto={deletePhoto}
                />
            ))}
            <form
                className="flex gap-2"
                onSubmit={(e) => {
                    e.preventDefault();
                    const room = newRoom.trim();
                    if (!room || rooms.includes(room)) return;
                    setLines((lines) => [...lines, ...NEW_ROOM.map((name) => line(room, name))]);
                    setNewRoom('');
                }}
            >
                <input value={newRoom} onChange={(e) => setNewRoom(e.target.value)} maxLength={60} placeholder={t('inventory.rooms.example')} aria-label={t('inventory.rooms.new')} className={inputClass} />
                <Button type="submit" variant="secondary" className="shrink-0" disabled={!newRoom.trim()}>{t('inventory.rooms.add')}</Button>
            </form>
            <Card>
                <label className="block text-sm font-semibold text-zinc-800">
                    {t('inventory.remarks')}
                    <textarea value={details.remarks} maxLength={3000} rows={3} onChange={(e) => changed({ ...now.current, details: { ...now.current.details, remarks: e.target.value } })} className={`${inputClass} mt-1.5 font-normal`} />
                </label>
            </Card>

            <Card>
                <h2 className="text-[1.4rem] text-zinc-950">{t('inventory.finish.title')}</h2>
                <p className="mt-2 text-[15px] text-zinc-600">{left ? t('inventory.finish.left', { count: left }) : t('inventory.finish.why')}</p>
                {problems.length > 0 && (
                    <div role="alert" className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-[15px] text-red-900">
                        <p className="font-semibold">{t('inventory.finish.missing')}</p>
                        <ul className="mt-1 list-disc pl-5">{problems.map((p) => <li key={p}>{t(`inventory.problems.${p}`)}</li>)}</ul>
                    </div>
                )}
                <Button className="mt-5" onClick={finish} disabled={finishing}>{t(finishing ? 'inventory.finish.working' : 'inventory.finish.action')}</Button>
            </Card>
            <p role="status" className={`sticky bottom-4 z-10 mx-auto w-fit max-w-full rounded-full border px-4 py-2 text-sm font-semibold shadow ${error ? 'border-red-200 bg-red-50 text-red-900' : 'border-zinc-200 bg-white text-zinc-700'}`}>
                {error || t(`inventory.save.${state}`)}
            </p>
        </div>
    );
}

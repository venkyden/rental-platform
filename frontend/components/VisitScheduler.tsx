'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { X } from 'lucide-react';
import { apiClient } from '@/lib/api';
import { apiErrorMessage } from '@/lib/apiError';
import { useLanguage } from '@/lib/LanguageContext';
import { byDay, parisDate, parisToIso, visitClock, visitDay, type Visit } from '@/lib/visits';
import { Button } from '@/components/ui/Button';
import { TallLink } from '@/components/tenant/TallLink';

const MINUTES = 30;
const field = 'mt-1 block h-12 w-full border border-zinc-300 bg-white px-4 text-[15px] text-zinc-900 !rounded-2xl';

/** A landlord offers times for one home, and sees which are taken. */
export default function VisitScheduler({ propertyId, rooms = [] }: { propertyId: string; rooms?: { label: string; index: number }[] }) {
    const { t, language } = useLanguage();
    const [times, setTimes] = useState<Visit[]>([]);
    const [date, setDate] = useState(() => parisDate(1));
    const [time, setTime] = useState('10:00');
    const [video, setVideo] = useState(false);
    const [room, setRoom] = useState('');
    const [working, setWorking] = useState(false);

    const load = useCallback(async () => {
        try {
            setTimes((await apiClient.client.get<Visit[]>('/visits/mine', { params: { property_id: propertyId } })).data);
        } catch (err) {
            toast.error(apiErrorMessage(err, t, t('visits.errors.load')));
        }
    }, [propertyId, t]);
    useEffect(() => { load(); }, [load]);

    const save = async (call: () => Promise<unknown>, done: string) => {
        setWorking(true);
        try {
            await call();
            toast.success(t(done));
        } catch (err) {
            toast.error(apiErrorMessage(err, t, t('visits.errors.failed')));
        } finally {
            await load();
            setWorking(false);
        }
    };

    const add = () => {
        if (!date || !time) return;
        const start = parisToIso(date, time);
        if (new Date(start) <= new Date()) {
            toast.error(t('visits.errors.past'));
            return;
        }
        save(() => apiClient.client.post('/visits/slots', [{
            property_id: propertyId,
            start_time: start,
            end_time: new Date(new Date(start).getTime() + MINUTES * 60_000).toISOString(),
            is_video: video,
            room_index: room === '' ? null : Number(room),
            room_label: room === '' ? null : rooms[Number(room)].label,
        }]), 'visits.done.added');
    };

    return (
        <section aria-labelledby="visit-times" className="space-y-5">
            <div>
                <h3 id="visit-times" className="text-2xl text-zinc-950">{t('visits.times')}</h3>
                <p className="mt-1 text-[14px] text-zinc-600">{t('visits.timesHelp')}</p>
            </div>
            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 text-sm font-semibold text-zinc-800">
                <label>{t('visits.date')}
                    <input type="date" value={date} min={parisDate()} onChange={(e) => setDate(e.target.value)} className={field} />
                </label>
                <label>{t('visits.time')}
                    <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className={field} />
                </label>
                <label>{t('visits.how')}
                    <select value={video ? 'video' : 'site'} onChange={(e) => setVideo(e.target.value === 'video')} className={field}>
                        <option value="site">{t('visits.onSite')}</option>
                        <option value="video">{t('visits.video')}</option>
                    </select>
                </label>
                {rooms.length > 1 && (
                    <label>{t('visits.what')}
                        <select value={room} onChange={(e) => setRoom(e.target.value)} className={field}>
                            <option value="">{t('visits.wholeHome')}</option>
                            {rooms.map((r) => <option key={r.index} value={r.index}>{r.label}</option>)}
                        </select>
                    </label>
                )}
                <Button disabled={working} onClick={add}>{t('visits.add')}</Button>
            </div>

            {times.length === 0 && <p className="text-[15px] text-zinc-600">{t('visits.noneOffered')}</p>}
            {byDay(times, language).map(([day, slots]) => (
                <div key={day}>
                    <p className="mb-1 text-sm font-semibold text-zinc-900">{day}</p>
                    <ul className="divide-y divide-zinc-200">
                        {slots.map((slot) => (
                            <li key={slot.id} className="flex min-h-12 items-center justify-between gap-3 text-[15px] text-zinc-800">
                                <span className="min-w-0 break-words">
                                    {visitClock(slot.start_time, language)} · {t(slot.is_video ? 'visits.video' : 'visits.onSite')}
                                    {slot.room_index !== null && rooms[slot.room_index] && ` · ${rooms[slot.room_index].label}`}
                                </span>
                                {slot.is_booked ? (
                                    <TallLink href="/visits" className="shrink-0">{t(slot.confirmed ? 'visits.state.confirmed' : 'visits.answer')}</TallLink>
                                ) : (
                                    <button
                                        type="button"
                                        disabled={working}
                                        onClick={() => save(() => apiClient.client.delete(`/visits/slots/${slot.id}`), 'visits.done.removed')}
                                        aria-label={t('visits.remove', { day: visitDay(slot.start_time, language), time: visitClock(slot.start_time, language) })}
                                        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-zinc-600 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                                    >
                                        <X className="h-4 w-4" aria-hidden="true" />
                                    </button>
                                )}
                            </li>
                        ))}
                    </ul>
                </div>
            ))}
        </section>
    );
}

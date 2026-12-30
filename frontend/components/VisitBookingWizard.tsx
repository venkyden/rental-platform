'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { apiClient } from '@/lib/api';
import { apiErrorMessage } from '@/lib/apiError';
import { useLanguage } from '@/lib/LanguageContext';
import { byDay, visitClock, type FreeTime, type Visit } from '@/lib/visits';
import { Button } from '@/components/ui/Button';
import { VisitCard } from '@/components/visits/VisitCard';

interface Props {
    propertyId: string;
    signedIn: boolean;
    rooms?: { label: string; index: number }[];
}

/** A student picks a time and asks for it; afterwards, their visit is shown here. */
export default function VisitBookingWizard({ propertyId, signedIn, rooms = [] }: Props) {
    const { t, language } = useLanguage();
    const [times, setTimes] = useState<FreeTime[]>([]);
    const [mine, setMine] = useState<Visit | null>(null);
    const [picked, setPicked] = useState<string | null>(null);
    const [sending, setSending] = useState(false);

    const load = useCallback(async () => {
        const [free, asked] = await Promise.allSettled([
            apiClient.client.get<FreeTime[]>(`/visits/slots/${propertyId}`),
            signedIn ? apiClient.client.get<Visit[]>('/visits/mine', { params: { property_id: propertyId } }) : Promise.reject(),
        ]);
        if (free.status === 'fulfilled') setTimes(free.value.data);
        setMine(asked.status === 'fulfilled' ? asked.value.data.find((v) => v.is_booked) ?? null : null);
    }, [propertyId, signedIn]);
    useEffect(() => { load(); }, [load]);

    const ask = async () => {
        setSending(true);
        try {
            await apiClient.client.post(`/visits/book/${picked}`);
            toast.success(t('visits.done.asked'));
        } catch (err) {
            toast.error(apiErrorMessage(err, t, t('visits.errors.failed')));
        } finally {
            setPicked(null);
            await load();
            setSending(false);
        }
    };

    return (
        <section aria-labelledby="visit-times" className="space-y-5">
            <h3 id="visit-times" className="text-2xl text-zinc-950">{t(mine ? 'visits.yours' : 'visits.ask')}</h3>
            {mine ? <VisitCard visit={mine} onChange={load} /> : times.length === 0 ? (
                <p className="text-[15px] text-zinc-600">{t('visits.noTimes')}</p>
            ) : (
                <>
                    <p className="text-[14px] text-zinc-600">{t('visits.askHelp')}</p>
                    {byDay(times, language).map(([day, slots]) => (
                        <div key={day}>
                            <p className="mb-2 text-sm font-semibold text-zinc-900">{day}</p>
                            <div className="flex flex-wrap gap-2">
                                {slots.map((slot) => (
                                    <button
                                        key={slot.id}
                                        type="button"
                                        aria-pressed={picked === slot.id}
                                        onClick={() => setPicked(slot.id)}
                                        className={`min-h-11 rounded-full border px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${picked === slot.id ? 'border-ink bg-ink text-white' : 'border-zinc-300 bg-white text-zinc-800 hover:border-gold'}`}
                                    >
                                        {visitClock(slot.start_time, language)} · {t(slot.is_video ? 'visits.video' : 'visits.onSite')}
                                        {slot.room_index !== null && rooms[slot.room_index] && ` · ${rooms[slot.room_index].label}`}
                                    </button>
                                ))}
                            </div>
                        </div>
                    ))}
                    <Button className="w-full" disabled={!picked || sending} onClick={ask}>{t('visits.askThis')}</Button>
                </>
            )}
        </section>
    );
}

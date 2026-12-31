'use client';

import { useLanguage } from '@/lib/LanguageContext';
import { byDay, visitClock, type FreeTime } from '@/lib/visits';

interface Props {
    times: FreeTime[];
    rooms: { label: string; index: number }[];
    picked?: string | null;
    onPick: (id: string) => void;
}

/** The free times of a home, by day. */
export function VisitTimes({ times, rooms, picked, onPick }: Props) {
    const { t, language } = useLanguage();
    return byDay(times, language).map(([day, slots]) => (
        <div key={day}>
            <p className="mb-2 text-sm font-semibold text-zinc-900">{day}</p>
            <div className="flex flex-wrap gap-2">
                {slots.map((slot) => (
                    <button
                        key={slot.id}
                        type="button"
                        aria-pressed={picked === slot.id}
                        onClick={() => onPick(slot.id)}
                        className={`min-h-11 rounded-full border px-4 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${picked === slot.id ? 'border-ink bg-ink text-white' : 'border-zinc-300 bg-white text-zinc-800 hover:border-gold'}`}
                    >
                        {visitClock(slot.start_time, language)} · {t(slot.is_video ? 'visits.video' : 'visits.onSite')}
                        {slot.room_index !== null && rooms[slot.room_index] && ` · ${rooms[slot.room_index].label}`}
                    </button>
                ))}
            </div>
        </div>
    ));
}

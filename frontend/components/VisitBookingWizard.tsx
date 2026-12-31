'use client';

import { useLanguage } from '@/lib/LanguageContext';
import type { FreeTime, Visit } from '@/lib/visits';
import { VisitCard } from '@/components/visits/VisitCard';
import { VisitTimes } from '@/components/visits/VisitTimes';

interface Props {
    times: FreeTime[];
    mine: Visit | null;
    rooms: { label: string; index: number }[];
    onPick: (id: string) => void;
    onChange: () => void;
}

/** The free times, each opening the request; afterwards, this student's visit. */
export default function VisitBookingWizard({ times, mine, rooms, onPick, onChange }: Props) {
    const { t } = useLanguage();
    return (
        <section aria-labelledby="visit-times" className="space-y-5">
            <h3 id="visit-times" className="text-2xl text-zinc-950">{t(mine ? 'visits.yours' : 'visits.ask')}</h3>
            {mine ? <VisitCard visit={mine} onChange={onChange} /> : times.length === 0 ? (
                <p className="text-[15px] text-zinc-600">{t('visits.noTimes')}</p>
            ) : (
                <>
                    <p className="text-[14px] text-zinc-600">{t('visits.askHelp')}</p>
                    <VisitTimes times={times} rooms={rooms} onPick={onPick} />
                </>
            )}
        </section>
    );
}

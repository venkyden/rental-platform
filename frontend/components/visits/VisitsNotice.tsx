'use client';

import useSWR from 'swr';
import { apiClient } from '@/lib/api';
import { useLanguage } from '@/lib/LanguageContext';
import { visitClock, visitDay, type Visit } from '@/lib/visits';
import { Card } from '@/components/ui/Card';
import { TallLink } from '@/components/tenant/TallLink';

/** On the home screens: requests to answer, else the next visit. Nothing when there is none. */
export function VisitsNotice() {
    const { t, language } = useLanguage();
    const { data } = useSWR<Visit[]>('/visits/mine', (url: string) => apiClient.client.get(url).then((r) => r.data));
    const visits = Array.isArray(data) ? data.filter((v) => v.is_booked) : [];
    if (visits.length === 0) return null;
    const toAnswer = visits.filter((v) => v.is_host && !v.confirmed).length;
    const next = visits[0];
    return (
        <Card>
            <p className="text-[15px] font-semibold text-zinc-950">
                {toAnswer === 1 ? t('visits.notice.one') : toAnswer > 1 ? t('visits.notice.many', { count: toAnswer }) : t('visits.notice.next', {
                    day: visitDay(next.start_time, language), time: visitClock(next.start_time, language),
                })}
            </p>
            <TallLink href="/visits" className="mt-3">{t('visits.notice.link')}</TallLink>
        </Card>
    );
}

'use client';

import { useState } from 'react';
import toast from 'react-hot-toast';
import { Video } from 'lucide-react';
import { apiClient } from '@/lib/api';
import { apiErrorMessage } from '@/lib/apiError';
import { useAuth } from '@/lib/useAuth';
import { useLanguage } from '@/lib/LanguageContext';
import { visitClock, visitDay, type Visit } from '@/lib/visits';
import { Button, ButtonLink, buttonClasses } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { TallLink } from '@/components/tenant/TallLink';

/** One visit asked for or confirmed, with what this person can do about it. */
export function VisitCard({ visit, onChange }: { visit: Visit; onChange: () => void }) {
    const { t, language } = useLanguage();
    const [asking, setAsking] = useState(false); // "are you sure?"
    const [working, setWorking] = useState(false);
    const { user } = useAuth();
    const { is_host: host, confirmed } = visit;
    const checkFirst = host && !confirmed && !user?.identity_verified;
    const side = host ? 'host' : 'visitor';

    const act = async (call: () => Promise<unknown>, done: string) => {
        setWorking(true);
        try {
            await call();
            toast.success(t(done));
        } catch (err) {
            toast.error(apiErrorMessage(err, t, t('visits.errors.failed')));
        } finally {
            setWorking(false);
            setAsking(false);
            onChange();
        }
    };
    const confirm = () => act(() => apiClient.client.post(`/visits/slots/${visit.id}/confirm`), 'visits.done.confirmed');
    const cancel = () => act(
        () => host ? apiClient.client.delete(`/visits/slots/${visit.id}`) : apiClient.client.post(`/visits/slots/${visit.id}/cancel`),
        'visits.done.cancelled');

    return (
        <Card role="article" aria-label={visit.property_title}>
            <div className="flex flex-wrap items-center gap-2">
                {confirmed ? <Chip tone="done">{t('visits.state.confirmed')}</Chip> : <Chip tone="todo">{t(`visits.state.${side}`)}</Chip>}
                <Chip>{t(visit.is_video ? 'visits.video' : 'visits.onSite')}</Chip>
            </div>
            <h2 className="mt-3 break-words text-[1.3rem] text-zinc-950">
                {visitDay(visit.start_time, language)}, {visitClock(visit.start_time, language)}
            </h2>
            <p className="mt-0.5 text-[13px] text-zinc-600">{t('visits.parisTime')}</p>
            <p className="mt-2 break-words text-[15px] text-zinc-700">
                {visit.property_title}
                {visit.room_index !== null && ` · ${t('property.bedroom')} ${visit.room_index + 1}`}
            </p>
            {host && <p className="text-[15px] text-zinc-700">{t('visits.with', { name: visit.visitor_name || t('applicants.anApplicant') })}</p>}
            {!host && visit.address && <p className="break-words text-[15px] font-semibold text-zinc-950">{visit.address}</p>}
            {!confirmed && (
                <p className="mt-2 text-[14px] text-zinc-600">{t(checkFirst ? 'visits.waiting.checkFirst' : host && visit.is_video ? 'visits.waiting.hostVideo' : `visits.waiting.${side}`)}</p>
            )}
            {!host && <p className="mt-2 text-[14px] text-zinc-600">{t('conversation.payNothing')}</p>}

            <div className="mt-4 flex flex-wrap items-center gap-2">
                {visit.meeting_link && (
                    <a href={visit.meeting_link} target="_blank" rel="noopener noreferrer" className={buttonClasses('primary')}>
                        <Video className="h-4 w-4" aria-hidden="true" />
                        {t('visits.join')}
                    </a>
                )}
                {checkFirst && <ButtonLink href="/verification">{t('visits.checkIdentity')}</ButtonLink>}
                {host && !confirmed && !checkFirst && <Button disabled={working} onClick={confirm}>{t('visits.confirm')}</Button>}
                {asking ? (
                    <>
                        <Button variant="dark" disabled={working} onClick={cancel}>{t(host && !confirmed ? 'visits.sureDecline' : 'visits.sureCancel')}</Button>
                        <Button variant="secondary" disabled={working} onClick={() => setAsking(false)}>{t('visits.keep')}</Button>
                    </>
                ) : (
                    <Button variant="secondary" disabled={working} onClick={() => setAsking(true)}>
                        {t(host && !confirmed ? 'visits.decline' : 'visits.cancel')}
                    </Button>
                )}
                <TallLink href={`/properties/${visit.property_id}`} className="px-2">{t('visits.listing')}</TallLink>
            </div>
        </Card>
    );
}

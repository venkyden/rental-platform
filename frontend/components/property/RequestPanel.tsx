'use client';

import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { apiClient } from '@/lib/api';
import { apiErrorMessage } from '@/lib/apiError';
import { useAuth } from '@/lib/useAuth';
import { useLanguage } from '@/lib/LanguageContext';
import { useToast } from '@/lib/ToastContext';
import type { FreeTime } from '@/lib/visits';
import { Button } from '@/components/ui/Button';
import { VisitTimes } from '@/components/visits/VisitTimes';

interface Props {
    propertyId: string;
    times: FreeTime[]; // none once a visit is asked for
    rooms: { label: string; index: number }[];
    firstPick: string | null;
    letter: string;
    onLetter: (text: string) => void;
    applied: boolean;
    onSignIn: () => void;
    onApplied: () => void;
    onTimesChanged: () => void;
    onClose: () => void;
}

const field = 'w-full rounded-2xl border border-zinc-300 bg-white px-4 py-3 text-base text-zinc-950 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/40';

/** One request to the landlord: a visit, an application, or both, sent together. */
export default function RequestPanel({ propertyId, times, rooms, firstPick, letter, onLetter, applied, onSignIn, onApplied, onTimesChanged, onClose }: Props) {
    const { t } = useLanguage();
    const { user, checkAuth } = useAuth();
    const toast = useToast();
    const panel = useRef<HTMLDivElement>(null);
    const [picked, setPicked] = useState(firstPick);
    const [wantsToApply, setWantsToApply] = useState(true);
    const [bio, setBio] = useState('');
    const [sending, setSending] = useState(false);

    useEffect(() => { panel.current?.focus(); }, []);

    const time = times.some((slot) => slot.id === picked) ? picked : null; // it may just have been taken
    const applying = !applied && (wantsToApply || times.length === 0);
    const needsBio = applying && !!user && !user.bio?.trim();
    const bioLength = bio.trim().length;
    const ready = (applying || !!time) && (!needsBio || (bioLength >= 40 && bioLength <= 300));

    const send = async () => {
        if (!user) return onSignIn();
        setSending(true);
        let bioSaved = !needsBio;
        try {
            if (needsBio) {
                await apiClient.client.patch('/auth/me', { bio: bio.trim() });
                bioSaved = true;
            }
            if (applying) {
                await apiClient.client.post('/applications', { property_id: propertyId, cover_letter: letter.trim(), visit_slot_id: time });
                onApplied();
            } else {
                await apiClient.client.post(`/visits/book/${time}`);
            }
            toast.success(t(applying ? (time ? 'property.request.sentBoth' : 'property.request.sentApplication') : 'visits.done.asked'));
            onClose();
        } catch (err: any) {
            const detail = String(err?.response?.data?.detail ?? '');
            if (!bioSaved) {
                toast.error(t(detail || err?.response?.status === 422 ? 'property.request.bioRefused' : 'property.request.error'));
            } else if (err?.response?.status === 409 && !detail.startsWith('visit_')) {
                onApplied();
                toast.info(t('property.request.already'));
            } else {
                toast.error(apiErrorMessage(err, t, t('property.request.error')));
            }
        } finally {
            if (needsBio && bioSaved) await checkAuth();
            onTimesChanged();
            setSending(false);
        }
    };

    return (
        <div className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-6">
            <div onClick={onClose} aria-hidden="true" className="absolute inset-0 bg-zinc-950/60" />
            <div
                ref={panel}
                role="dialog"
                aria-modal="true"
                aria-labelledby="request-title"
                tabIndex={-1}
                onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}
                className="relative flex max-h-[92dvh] w-full max-w-xl flex-col rounded-t-[1.75rem] bg-white shadow-2xl focus:outline-none sm:rounded-[1.75rem]"
            >
                <div className="flex items-start justify-between gap-4 px-5 pt-5 sm:px-8 sm:pt-7">
                    <h2 id="request-title" className="text-[1.7rem] text-zinc-950">{t(times.length ? 'property.request.title' : 'property.request.titleApply')}</h2>
                    <button type="button" onClick={onClose} aria-label={t('property.request.close')} className="-mr-2 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-zinc-600 hover:bg-zinc-100">
                        <X className="h-5 w-5" aria-hidden="true" />
                    </button>
                </div>

                <div className="space-y-5 overflow-y-auto px-5 py-4 sm:px-8">
                    {times.length > 0 && (
                        <section aria-label={t('visits.times')} className="space-y-4">
                            <p className="text-[14px] text-zinc-600">{t('property.request.pickTime')}</p>
                            <VisitTimes times={times} rooms={rooms} picked={time} onPick={(id) => setPicked(id === time ? null : id)} />
                        </section>
                    )}
                    {!applied && times.length > 0 && (
                        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px] font-semibold text-zinc-900">
                            <input type="checkbox" checked={wantsToApply} onChange={(e) => setWantsToApply(e.target.checked)} className="h-5 w-5 accent-zinc-900" />
                            {t('property.request.applyToo')}
                        </label>
                    )}
                    {applying && (
                        <label className="block space-y-2">
                            <span className="text-sm font-semibold text-zinc-950">{t('property.request.letter')}</span>
                            <textarea value={letter} onChange={(e) => onLetter(e.target.value)} rows={4} maxLength={2000} className={field} />
                        </label>
                    )}
                    {needsBio && (
                        <div className="space-y-2">
                            <label htmlFor="request-bio" className="block text-sm font-semibold text-zinc-950">{t('property.request.bio')}</label>
                            <textarea id="request-bio" aria-describedby="request-bio-help" value={bio} onChange={(e) => setBio(e.target.value)} rows={3} maxLength={300} placeholder={t('property.request.bioExample')} className={field} />
                            <p id="request-bio-help" className="flex justify-between gap-4 text-[13px] text-zinc-600">
                                <span>{t('property.request.bioHelp')}</span>
                                <span className="shrink-0">{bioLength}/300</span>
                            </p>
                        </div>
                    )}
                </div>

                <div className="border-t border-zinc-200 px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-8 sm:pb-6">
                    <Button className="w-full" disabled={sending || !ready} onClick={send}>
                        {t(sending ? 'property.request.sending' : user ? 'property.request.send' : 'property.request.signIn')}
                    </Button>
                    <p className="mt-2 text-center text-[13px] text-zinc-600">{t('property.request.payNothing')}</p>
                </div>
            </div>
        </div>
    );
}

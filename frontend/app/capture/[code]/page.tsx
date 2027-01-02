'use client';

import { useState, useRef, useEffect, use } from 'react';
import { apiClient } from '@/lib/api';
import { apiErrorMessage } from '@/lib/apiError';
import { compressImage, isVideoFile } from '@/lib/mediaFile';
import { useToast } from '@/lib/ToastContext';
import { useLanguage } from '@/lib/LanguageContext';
import { Camera, CheckCircle2, ChevronLeft, ChevronRight, MapPin, Video, WifiOff } from 'lucide-react';
import { MediaReview } from '@/components/capture/MediaReview';
import { PhotoTips, WhereToStand } from '@/components/capture/PhotoTips';
import { PhotoCount, SpacePicker } from '@/components/capture/SpacePicker';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { bedroomOf, photoSpaceName, photoSpaces, photoTag } from '@/lib/photoSpaces';
import TapList from '@/components/walkthrough/TapList';
import FlatmatesFields from '@/components/walkthrough/FlatmatesFields';
import { flattenAnswers, itemsFor, spaceKeys, spaceLabel, type Flatmates, type SpaceAnswers } from '@/lib/walkthrough';
import { enqueue, failureOf, parseQueue, targetOf, withoutSent, type AnswersBody } from '@/lib/walkthroughQueue';

interface Room {
    index: number;
    surface?: number | null;
}

export default function CapturePage({ params }: { params: Promise<{ code: string }> }) {
    const { code } = use(params);
    const { showToast } = useToast();
    const { language, setLanguage, t } = useLanguage();
    const fr = language === 'fr';
    const [step, setStep] = useState<'intro' | 'shoot' | 'preview' | 'uploading' | 'success' | 'finished' | 'answers' | 'space'>('intro');
    const [files, setFiles] = useState<File[]>([]);
    const [previewUrls, setPreviewUrls] = useState<string[]>([]);
    const [location, setLocation] = useState<{ lat: number; lng: number; accuracy: number } | null>(null);
    const [isOffline, setIsOffline] = useState(false);
    const [pendingCount, setPendingCount] = useState(0);
    const [sessionDetails, setSessionDetails] = useState<any>(null);
    const [rooms, setRooms] = useState<Room[]>([]);
    // The part of the home being photographed, or 'video'. Chosen before the camera opens,
    // so that no photo arrives without its room: each bedroom to let needs its own.
    const [space, setSpace] = useState<string | null>(null);
    // Photos already on the listing, by part of the home.
    const [taken, setTaken] = useState<Record<string, number>>({});
    const [keptOnPhone, setKeptOnPhone] = useState(false);
    // The photo being taken again; null adds a new one.
    const retaking = useRef<number | null>(null);
    const [loadError, setLoadError] = useState(false);

    // Quick answers (the tap lists). `openSpace` is a space key or 'flatmates'.
    const [walk, setWalk] = useState<{ bedrooms: number; shared: boolean } | null>(null);
    const [answers, setAnswers] = useState<Record<string, SpaceAnswers>>({});
    const [flatmates, setFlatmates] = useState<Flatmates>({});
    const [openSpace, setOpenSpace] = useState<string | null>(null);
    const [draft, setDraft] = useState<SpaceAnswers>({});
    const [flatmatesDraft, setFlatmatesDraft] = useState<Flatmates>({});
    const [savingAnswers, setSavingAnswers] = useState(false);
    const [waitingAnswers, setWaitingAnswers] = useState(0);
    const pendingKey = `roomivo-walkthrough-pending:${code}`;
    // The sending run in progress, if any. A new save waits for it, so an older waiting
    // answer can never reach the server after a newer one.
    const flushRun = useRef<Promise<void> | null>(null);
    // Sending can start before the stored language has loaded and finish after it, so the
    // messages it shows read the current translator and room count, not the first render's.
    const tNow = useRef(t);
    tNow.current = t;
    const walkNow = useRef(walk);
    walkNow.current = walk;
    // A request that hangs on a weak connection must end, so the answer can wait on the phone.
    const ANSWER_TIMEOUT_MS = 15000;

    const fileInputRef = useRef<HTMLInputElement>(null);
    const videoInputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        const handleOnline = () => { setIsOffline(false); syncOfflineQueue(); flushPendingAnswers(); };
        const handleOffline = () => setIsOffline(true);
        // A phone that was never "offline" (a timeout, a server error) gets no online event.
        const handleVisible = () => { if (document.visibilityState === 'visible') flushPendingAnswers(); };
        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);
        document.addEventListener('visibilitychange', handleVisible);
        setIsOffline(!navigator.onLine);
        loadSessionDetails();
        requestLocation();

        let unsubscribe: (() => void) | null = null;
        import('@/lib/backgroundSync')
            .then(({ backgroundSyncManager }) => {
                unsubscribe = backgroundSyncManager.subscribe((count: number) => {
                    setPendingCount(count);
                });
            })
            .catch(() => {
                // IndexedDB unavailable (e.g. mobile private browsing) — offline queue disabled
                console.warn('Offline queue unavailable — uploads will not be queued for retry.');
            });

        return () => {
            unsubscribe?.();
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
            document.removeEventListener('visibilitychange', handleVisible);
        };
    }, []);

    const requestLocation = () => {
        if (!navigator.geolocation) return;
        navigator.geolocation.getCurrentPosition(
            (pos) => setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }),
            () => { /* silently ignore denied/unavailable */ },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
        );
    };

    const loadSessionDetails = async () => {
        try {
            const res = await apiClient.client.get(`/properties/media-sessions/${code}`);
            setSessionDetails(res.data);
            setLoadError(false);
            if (res.data.rooms) setRooms(res.data.rooms);
            if (res.data.photos) setTaken(res.data.photos);
            if (res.data.walkthrough) {
                applyWalkthrough(res.data.walkthrough);
                flushPendingAnswers();
            }
        } catch (e) {
            console.error(e);
            setWaitingAnswers(readPendingAnswers().length);
            setLoadError(true);
        }
    };

    const applyWalkthrough = (data: any) => {
        setWalk({ bedrooms: Math.max(1, Number(data.bedrooms) || 1), shared: !!data.is_colocation });
        // Answers saved on this phone but not yet sent stay on screen until they are.
        const waiting = readPendingAnswers();
        const spaces = flattenAnswers(data.answers);
        let household: Flatmates = {};
        if (data.flatmates) {
            const { answered_at: _answeredAt, ...rest } = data.flatmates as Flatmates;
            household = rest;
        }
        for (const body of waiting) {
            if (body.space) spaces[body.space] = body.answers ?? {};
            if (body.flatmates) household = body.flatmates;
        }
        setAnswers(spaces);
        setFlatmates(household);
        setWaitingAnswers(waiting.length);
    };

    const readPendingAnswers = (): AnswersBody[] => {
        try {
            return parseQueue(localStorage.getItem(pendingKey));
        } catch {
            return [];
        }
    };

    const writePendingAnswers = (queue: AnswersBody[]) => {
        try {
            if (queue.length) localStorage.setItem(pendingKey, JSON.stringify(queue));
            else localStorage.removeItem(pendingKey);
            setWaitingAnswers(queue.length);
            return true;
        } catch {
            return false;
        }
    };

    const answerLabel = (target: string, bedrooms: number) =>
        target === 'flatmates'
            ? tNow.current('walkthrough.flatmates.title', undefined, 'Who lives here')
            : spaceLabel(tNow.current, target, bedrooms);

    // Send what is waiting on this phone, oldest first, one run at a time. A connection or
    // server problem stops the run and keeps everything; an answer the server refuses is
    // dropped and the landlord is told which space to answer again.
    const flushPendingAnswers = (): Promise<void> => {
        if (flushRun.current) return flushRun.current;
        if (!readPendingAnswers().length) return Promise.resolve();
        flushRun.current = sendWaitingAnswers().finally(() => { flushRun.current = null; });
        return flushRun.current;
    };

    const sendWaitingAnswers = async () => {
        const refused: string[] = [];
        let latest: any = null;
        let expired = false;
        for (let body = readPendingAnswers()[0]; body; body = readPendingAnswers()[0]) {
            let kept: boolean;
            try {
                const res = await apiClient.client.put(`/properties/media-sessions/${code}/answers`, body, { timeout: ANSWER_TIMEOUT_MS });
                latest = res.data;
                kept = writePendingAnswers(withoutSent(readPendingAnswers(), body));
            } catch (err: any) {
                const failure = failureOf(err?.response?.status);
                if (failure === 'retry-later') break;
                if (failure === 'link-expired') { expired = true; break; }
                console.error('[capture] a saved answer was refused', err.response?.data);
                refused.push(targetOf(body));
                kept = writePendingAnswers(withoutSent(readPendingAnswers(), body));
            }
            // Storage that cannot be written would hand back the same entry forever.
            if (!kept) break;
        }
        if (latest) applyWalkthrough(latest);
        if (refused.length) {
            const bedrooms = latest ? Math.max(1, Number(latest.bedrooms) || 1) : walkNow.current?.bedrooms ?? 1;
            showToast(tNow.current('walkthrough.capture.notAccepted', { spaces: refused.map((r) => answerLabel(r, bedrooms)).join(', ') },
                `These answers were not accepted. Please answer again: ${refused.join(', ')}`), 'error', 8000);
            if (!latest) loadSessionDetails();
        }
        if (expired) setLoadError(true);
    };

    const openAnswers = (spaceKey: string) => {
        setOpenSpace(spaceKey);
        if (spaceKey === 'flatmates') setFlatmatesDraft(flatmates);
        else setDraft(answers[spaceKey] ?? {});
        setStep('space');
    };

    const saveAnswers = async () => {
        if (!openSpace) return;
        const body: AnswersBody = openSpace === 'flatmates' ? { flatmates: flatmatesDraft } : { space: openSpace, answers: draft };
        setSavingAnswers(true);
        try {
            if (flushRun.current) await flushRun.current;
            // Kept on the phone first, replacing any older answer for this space, so that a
            // reload or a lost connection mid-request can never send the older one instead.
            const kept = writePendingAnswers(enqueue(readPendingAnswers(), body));
            try {
                const res = await apiClient.client.put(`/properties/media-sessions/${code}/answers`, body, { timeout: ANSWER_TIMEOUT_MS });
                writePendingAnswers(withoutSent(readPendingAnswers(), body));
                applyWalkthrough(res.data);
                showToast(t('walkthrough.capture.saved', undefined, 'Answers saved'), 'success', 2000);
                setStep('answers');
                flushPendingAnswers();
            } catch (err: any) {
                const failure = failureOf(err?.response?.status);
                if (failure === 'retry-later' && kept) {
                    if (body.space) setAnswers((prev) => ({ ...prev, [body.space as string]: body.answers ?? {} }));
                    if (body.flatmates) setFlatmates(body.flatmates);
                    showToast(t('walkthrough.capture.savedOffline', undefined, 'Saved on this phone. It will be sent as soon as the connection allows.'), 'info');
                    setStep('answers');
                } else if (failure === 'retry-later') {
                    showToast(t('walkthrough.capture.cannotStore', undefined, 'Could not send, and this phone cannot keep answers. Please try again when the connection is back.'), 'error');
                } else if (failure === 'link-expired') {
                    setLoadError(true);
                } else {
                    writePendingAnswers(withoutSent(readPendingAnswers(), body));
                    console.error('[capture] could not save answers', err);
                    showToast(t('walkthrough.capture.saveError', undefined, 'Could not save. Please try again.'), 'error');
                }
            }
        } finally {
            setSavingAnswers(false);
        }
    };

    const syncOfflineQueue = async () => {
        const { backgroundSyncManager } = await import('@/lib/backgroundSync');
        await backgroundSyncManager.sync();
        if (pendingCount > 0) {
            showToast(t('photoGuide.sendingWaiting'), 'info');
        }
    };

    const [uploadProgress, setUploadProgress] = useState(0);

    const hasVideo = !!sessionDetails?.has_video || files.some(isVideoFile);

    const openCamera = (replace: number | null = null) => {
        retaking.current = replace;
        const video = replace === null ? space === 'video' : isVideoFile(files[replace]);
        (video ? videoInputRef : fileInputRef).current?.click();
    };

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const picked = Array.from(e.target.files ?? []);
        e.target.value = '';
        const replace = retaking.current;
        retaking.current = null;
        const kept: File[] = [];
        for (const f of picked) {
            if (isVideoFile(f)) {
                if (f.size > 100 * 1024 * 1024) showToast(t('properties.new.videoTooLong'), 'error');
                else kept.push(f);
            } else if (f.size > 15 * 1024 * 1024) {
                showToast(t('photoGuide.photoTooBig'), 'error');
            } else {
                kept.push(await compressImage(f));
            }
        }
        if (!kept.length) return;
        const urls = kept.map((f) => URL.createObjectURL(f));
        if (replace !== null) URL.revokeObjectURL(previewUrls[replace]);
        const put = <T,>(list: T[], added: T[]) => (replace === null ? [...list, ...added] : [...list.slice(0, replace), ...added, ...list.slice(replace + 1)]);
        setFiles((prev) => put(prev, kept));
        setPreviewUrls((prev) => put(prev, urls));
        setStep('preview');
    };

    const keepOnly = (left: File[]) => {
        previewUrls.forEach((url, i) => { if (!left.includes(files[i])) URL.revokeObjectURL(url); });
        setPreviewUrls(previewUrls.filter((_, i) => left.includes(files[i])));
        setFiles(left);
    };

    const removeFile = (index: number) => {
        const left = files.filter((_, i) => i !== index);
        keepOnly(left);
        if (!left.length) setStep('shoot');
    };

    const pickSpace = (next: string) => {
        setSpace(next);
        setStep('shoot');
        window.scrollTo(0, 0);
    };

    const backToList = () => {
        keepOnly([]);
        setSpace(null);
        setStep('intro');
    };

    const queueForLater = async (file: File, metadata: object) => {
        try {
            const { backgroundSyncManager } = await import('@/lib/backgroundSync');
            await backgroundSyncManager.enqueueAndSync(file, JSON.stringify(metadata), code, isVideoFile(file) ? 'video' : 'photo');
            return true;
        } catch {
            return false; // this phone can't keep files: the photo stays on screen instead
        }
    };

    const handleUpload = async () => {
        if (files.length === 0 || !code) return;
        setStep('uploading');
        setUploadProgress(0);
        const left: File[] = [];
        let waiting = false;

        for (const [idx, file] of files.entries()) {
            const isVideo = isVideoFile(file);
            const metadata = {
                latitude: location?.lat || null,
                longitude: location?.lng || null,
                gps_accuracy: location?.accuracy || null,
                captured_at: new Date().toISOString(),
                media_type: isVideo ? 'video' : 'photo',
                ...photoTag(t, isVideo ? null : space),
            };
            let status = 0;
            try {
                if (isOffline) throw new Error('offline');
                await apiClient.uploadPropertyMedia(file, JSON.stringify(metadata), code);
                status = 200;
            } catch (err: any) {
                status = err?.response?.status;
                // Sending a refused file again would not help. Anything else can wait on the phone.
                if (failureOf(status) === 'retry-later' && await queueForLater(file, metadata)) {
                    waiting = true;
                    status = 200;
                } else {
                    showToast(apiErrorMessage(err, t, t('properties.new.photoFailed')), 'error');
                    left.push(file);
                }
            }
            if (status === 200 && isVideo) setSessionDetails((prev: any) => ({ ...prev, has_video: true }));
            if (status === 200 && !isVideo && space) setTaken((prev) => ({ ...prev, [space]: (prev[space] ?? 0) + 1 }));
            setUploadProgress(Math.round(((idx + 1) * 100) / files.length));
        }

        keepOnly(left); // what was not accepted stays on screen, to be taken again
        setKeptOnPhone(waiting);
        setStep(left.length ? 'preview' : 'success');
        window.scrollTo(0, 0);
    };

    const spaces = photoSpaces(rooms.map((room) => room.index));
    // What the server asks for before publishing: each bedroom to let, or any photo of a studio.
    const needed = spaces.filter((s) => (bedroomOf(s) === null ? s === 'main' && !Object.keys(taken).length : !taken[s]));
    // The next part without a photo, the ones the listing needs first.
    const next = needed[0] ?? spaces.find((s) => !taken[s] && s !== 'other');
    const spaceName = space === 'video' ? t('photoGuide.video') : space ? photoSpaceName(t, space) : '';
    const surface = space && rooms.find((room) => room.index === bedroomOf(space))?.surface;

    return (
        <div className="min-h-screen bg-paper text-zinc-900">
            <main className="mx-auto flex min-h-screen max-w-xl flex-col px-5 py-6">
                <header className="mb-6 flex min-h-11 items-center justify-between gap-3">
                    {step === 'shoot' || step === 'answers' ? (
                        <button type="button" onClick={backToList} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-zinc-700 hover:text-zinc-950">
                            <ChevronLeft className="h-4 w-4" aria-hidden="true" />{t('photoGuide.allRooms')}
                        </button>
                    ) : <span className="font-display text-lg italic text-gold-text">Roomivo</span>}
                    <div className="flex items-center gap-3">
                        {pendingCount > 0 && (
                            <span className="flex items-center gap-2 rounded-full bg-ink px-3 py-1.5 text-xs font-bold text-white">
                                <WifiOff className="h-3 w-3" aria-hidden="true" />{t('photoGuide.waiting', { count: pendingCount })}
                            </span>
                        )}
                        <button
                            type="button" onClick={() => setLanguage(fr ? 'en' : 'fr')}
                            className="min-h-11 rounded-full border border-zinc-300 bg-white px-4 text-xs font-bold text-zinc-900 hover:border-gold"
                        >
                            {fr ? 'EN' : 'FR'}
                        </button>
                    </div>
                </header>

                {loadError && (
                    <div>
                        <PageHeader title={t('photoGuide.linkTitle')} subtitle={t('photoGuide.linkBody')} />
                        {waitingAnswers > 0 && (
                            <p className="mt-6 font-semibold text-amber-800" data-testid="answers-not-sent">
                                {t('walkthrough.capture.linkExpired', { count: waitingAnswers },
                                    `Answers kept on this phone were not sent: ${waitingAnswers}. Please enter them again from a new link or on your listing's edit page.`)}
                            </p>
                        )}
                    </div>
                )}

                {!loadError && step === 'intro' && (
                    <div className="space-y-8">
                        <div>
                            <PageHeader title={t('photoGuide.title')} subtitle={t('photoGuide.intro')} />
                            {sessionDetails?.target_address && (
                                <p className="mt-3 flex items-start gap-2 text-sm text-zinc-700">
                                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-gold-ink" aria-hidden="true" />{sessionDetails.target_address}
                                </p>
                            )}
                        </div>
                        <Card tone="wash">
                            <h2 className="text-xl text-zinc-950">{t('photoGuide.beforeTitle')}</h2>
                            <PhotoTips of="before" className="mt-4" />
                        </Card>
                        <section>
                            <h2 className="mb-4 text-xl text-zinc-950">{t('photoGuide.pick')}</h2>
                            <SpacePicker spaces={spaces} taken={taken} needed={needed} hasVideo={hasVideo} onPick={pickSpace} />
                            <p className="mt-4 text-sm text-zinc-600">{t('photoGuide.location')}</p>
                        </section>
                        {walk && (
                            <Card data-testid="quick-answers-card">
                                <h2 className="text-xl text-zinc-950">{t('walkthrough.capture.title', undefined, 'Quick answers')}</h2>
                                <p className="mt-2 text-sm text-zinc-600">
                                    {t('walkthrough.capture.body', undefined, 'Students ask the same things about every home. Answer once here, room by room, and the listing shows it.')}
                                </p>
                                <Button variant="secondary" className="mt-5 w-full" onClick={() => setStep('answers')}>
                                    {t('walkthrough.capture.open', undefined, 'Answer the questions')}
                                </Button>
                            </Card>
                        )}
                    </div>
                )}

                {!loadError && step === 'shoot' && space && (
                    <div className="flex flex-1 flex-col gap-6">
                        <div>
                            <h1 className="text-zinc-950">{spaceName}{surface ? <span className="text-zinc-500"> · {surface} m²</span> : null}</h1>
                            {space !== 'video' && !!taken[space] && (
                                <p className="mt-2 text-sm text-zinc-600"><PhotoCount count={taken[space]} /> · {t('photoGuide.alreadySent')}</p>
                            )}
                        </div>
                        {space !== 'video' && <WhereToStand space={space} />}
                        <PhotoTips of={space} />
                        <div className="sticky bottom-0 mt-auto bg-paper py-4">
                            <Button className="w-full" onClick={() => openCamera()}>
                                {space === 'video' ? <Video className="h-4 w-4" aria-hidden="true" /> : <Camera className="h-4 w-4" aria-hidden="true" />}
                                {t(space === 'video' ? 'photoGuide.film' : 'photoGuide.take')}
                            </Button>
                        </div>
                    </div>
                )}

                {!loadError && step === 'preview' && (
                    <div className="flex flex-1 flex-col gap-6">
                        <PageHeader eyebrow={spaceName} title={t('photoGuide.checkTitle')} subtitle={t(space === 'video' ? 'photoGuide.checkVideo' : 'photoGuide.checkPhoto')} />
                        <MediaReview files={files} urls={previewUrls} onRetake={openCamera} onRemove={removeFile} />
                        <p className="text-sm text-zinc-600">{t('photoGuide.watermark')}</p>
                        <div className="sticky bottom-0 mt-auto space-y-3 bg-paper py-4">
                            <Button className="w-full" onClick={handleUpload}>{files.length === 1 ? t('photoGuide.sendOne') : t('photoGuide.send', { count: files.length })}</Button>
                            {space !== 'video' && (
                                <Button variant="secondary" className="w-full" onClick={() => openCamera()}>
                                    <Camera className="h-4 w-4" aria-hidden="true" />{t('photoGuide.another')}
                                </Button>
                            )}
                        </div>
                    </div>
                )}

                {step === 'uploading' && (
                    <div className="flex flex-1 flex-col items-center justify-center text-center" role="status">
                        <p className="font-display text-5xl text-gold-ink">{uploadProgress} %</p>
                        <h1 className="mt-4 text-zinc-950">{t('photoGuide.sending')}</h1>
                        <p className="mt-2 text-zinc-600">{t('photoGuide.keepOpen')}</p>
                    </div>
                )}

                {!loadError && step === 'success' && (
                    <div className="flex flex-1 flex-col justify-center gap-6">
                        <CheckCircle2 className="h-12 w-12 text-gold-ink" aria-hidden="true" />
                        <PageHeader
                            eyebrow={spaceName} title={t(keptOnPhone ? 'photoGuide.waitingTitle' : 'photoGuide.sentTitle')}
                            subtitle={keptOnPhone ? t('photoGuide.waitingBody') : needed.length
                                ? t('photoGuide.stillNeeded', { rooms: needed.map((s) => photoSpaceName(t, s)).join(', ') }) : t('photoGuide.enough')}
                        />
                        <div className="space-y-3">
                            {next && <Button arrow className="w-full" onClick={() => pickSpace(next)}>{t('photoGuide.next', { room: photoSpaceName(t, next) })}</Button>}
                            <Button variant={next ? 'secondary' : 'primary'} className="w-full" onClick={backToList}>{t('photoGuide.allRooms')}</Button>
                            {walk && !needed.length && (
                                <Button variant="secondary" className="w-full" onClick={() => setStep('answers')}>{t('walkthrough.capture.open', undefined, 'Answer the questions')}</Button>
                            )}
                            <button type="button" onClick={() => setStep('finished')} className="min-h-11 w-full text-sm font-semibold text-zinc-700 underline underline-offset-4 hover:text-zinc-950">
                                {t('photoGuide.done')}
                            </button>
                        </div>
                    </div>
                )}

                {!loadError && step === 'answers' && walk && (
                    <div className="flex-1 flex flex-col">
                        <div className="mb-8 space-y-3">
                            <h1 className="text-zinc-950">
                                {t('walkthrough.capture.title', undefined, 'Quick answers')}
                            </h1>
                            <p className="text-base text-zinc-600">
                                {t('walkthrough.capture.pick', undefined, 'Pick a space. Leave a line empty if it does not apply.')}
                            </p>
                        </div>
                        {waitingAnswers > 0 && (
                            <div className="mb-6 flex items-center justify-between gap-4 rounded-2xl bg-amber-50 px-5 py-4" data-testid="answers-waiting">
                                <span className="text-sm font-semibold text-amber-800">
                                    {t('walkthrough.capture.waiting', { count: waitingAnswers }, `Answers waiting to be sent: ${waitingAnswers}`)}
                                </span>
                                <button
                                    onClick={() => flushPendingAnswers()}
                                    className="min-h-11 rounded-full bg-white px-4 text-sm font-bold text-zinc-900"
                                >
                                    {t('walkthrough.capture.sendNow', undefined, 'Send now')}
                                </button>
                            </div>
                        )}
                        <ul className="space-y-3" data-testid="answer-spaces">
                            {[...spaceKeys(walk.bedrooms), ...(walk.shared ? ['flatmates'] : [])].map((key) => {
                                const total = key === 'flatmates' ? 0 : itemsFor(key).length;
                                const done = key === 'flatmates'
                                    ? Object.keys(flatmates).length
                                    : Object.keys(answers[key] ?? {}).length;
                                return (
                                    <li key={key}>
                                        <button
                                            onClick={() => openAnswers(key)}
                                            className="flex w-full items-center justify-between gap-4 rounded-[1.5rem] border border-zinc-200 bg-white px-5 py-4 text-left transition-colors hover:border-gold"
                                        >
                                            <span className="font-semibold text-zinc-950">
                                                {key === 'flatmates' ? t('walkthrough.flatmates.title', undefined, 'Who lives here') : spaceLabel(t, key, walk.bedrooms)}
                                            </span>
                                            <span className="flex items-center gap-2 text-sm text-zinc-600">
                                                {key !== 'flatmates' && t('walkthrough.progress', { done, total }, `${done} of ${total} answered`)}
                                                {done > 0 && <CheckCircle2 className="h-4 w-4 text-zinc-900" aria-hidden="true" />}
                                                <ChevronRight className="h-4 w-4" aria-hidden="true" />
                                            </span>
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                        <div className="mt-auto pt-10">
                            <Button
                                onClick={() => setStep('intro')}
                                className="w-full"
                            >
                                {t('walkthrough.capture.backToPhotos', undefined, 'Back to photos')}
                            </Button>
                        </div>
                    </div>
                )}

                {!loadError && step === 'space' && walk && openSpace && (
                    <div className="flex-1 flex flex-col">
                        <h1 className="mb-6 text-zinc-950">
                            {openSpace === 'flatmates' ? t('walkthrough.flatmates.title', undefined, 'Who lives here') : spaceLabel(t, openSpace, walk.bedrooms)}
                        </h1>
                        {openSpace === 'flatmates'
                            ? <FlatmatesFields value={flatmatesDraft} onChange={setFlatmatesDraft} />
                            : <TapList spaceKey={openSpace} value={draft} onChange={setDraft} />}
                        <div className="mt-auto space-y-4 pt-10">
                            <Button
                                onClick={saveAnswers}
                                disabled={savingAnswers}
                                className="w-full"
                            >
                                {t('walkthrough.capture.save', undefined, 'Save')}
                            </Button>
                            <Button
                                onClick={() => setStep('answers')}
                                variant="secondary" className="w-full"
                            >
                                {t('walkthrough.capture.back', undefined, 'Back')}
                            </Button>
                        </div>
                    </div>
                )}

                {step === 'finished' && (
                    <div className="flex flex-1 flex-col justify-center gap-6">
                        <CheckCircle2 className="h-12 w-12 text-gold-ink" aria-hidden="true" />
                        <PageHeader
                            title={t('photoGuide.finishedTitle')}
                            subtitle={`${needed.length ? `${t('photoGuide.stillNeeded', { rooms: needed.map((s) => photoSpaceName(t, s)).join(', ') })} ` : ''}${t('photoGuide.finishedBody')}`}
                        />
                        <Button variant="secondary" className="w-full" onClick={backToList}>{t('photoGuide.allRooms')}</Button>
                    </div>
                )}

                <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*" capture="environment" multiple className="hidden" />
                <input type="file" ref={videoInputRef} onChange={handleFileChange} accept="video/*" capture="environment" className="hidden" />
            </main>
        </div>
    );
}

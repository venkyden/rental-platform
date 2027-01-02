'use client';

import { useCallback, useEffect, useState } from 'react';
import { Camera } from 'lucide-react';
import { PhotoTips } from '@/components/capture/PhotoTips';
import QRCodeDisplay from '@/components/QRCodeDisplay';
import PhotoManager, { listingPhotos, type ListingPhoto } from '@/components/property/PhotoManager';
import { buttonClasses } from '@/components/ui/Button';
import { apiClient } from '@/lib/api';
import { apiErrorMessage } from '@/lib/apiError';
import { useLanguage } from '@/lib/LanguageContext';
import { compressImage, isVideoFile } from '@/lib/mediaFile';
import { bedroomOf, photoSpaceName, photoSpaces, photoTag } from '@/lib/photoSpaces';
import { useToast } from '@/lib/ToastContext';
import { Hint } from './fields';
import type { MediaSession, RoomDetails } from './types';

interface Props {
    propertyId: string;
    session: MediaSession;
    rooms: RoomDetails[];
    photos: ListingPhoto[];
    onPhotos: (photos: ListingPhoto[]) => void;
}

const LONGEST_VIDEO = 100 * 1024 * 1024; // the server's limit

/** Rooms to let that no photo shows yet: the server asks for one of each. */
export function roomsWithoutPhoto(rooms: RoomDetails[], photos: ListingPhoto[]): number[] {
    return rooms.flatMap((room, i) => (room.status === 'occupied' || photos.some((photo) => photo.room_index === i) ? [] : [i]));
}

export default function PhotosStep({ propertyId, session, rooms, photos, onPhotos }: Props) {
    const { t } = useLanguage();
    const toast = useToast();
    const [sending, setSending] = useState<{ done: number; total: number } | null>(null);
    const captureUrl = `${window.location.origin}/capture/${session.verification_code}`;

    const reload = useCallback(async () => {
        const { data } = await apiClient.client.get(`/properties/${propertyId}`);
        onPhotos(listingPhotos(data.photos));
    }, [propertyId, onPhotos]);

    // Photos taken with the phone, through the QR code, appear here.
    useEffect(() => {
        const look = () => { reload().catch(() => {}); };
        look();
        const timer = setInterval(look, 5000);
        return () => clearInterval(timer);
    }, [reload]);

    const add = async (files: File[], space: string | null) => {
        let failure = '';
        let filmed = photos.some((photo) => photo.media_type === 'video');
        setSending({ done: 0, total: files.length });
        for (const [i, file] of files.entries()) {
            const video = isVideoFile(file);
            if (video && filmed) {
                failure = t('properties.new.oneVideo');
            } else if (video && file.size > LONGEST_VIDEO) {
                failure = t('properties.new.videoTooLong');
            } else {
                try {
                    // No position: a file chosen here says nothing about where it was taken.
                    await apiClient.uploadPropertyMedia(video ? file : await compressImage(file), {
                        media_type: video ? 'video' : 'photo',
                        // A video shows the whole home, unless it was added for one bedroom.
                        ...photoTag(t, video && space && bedroomOf(space) === null ? null : space),
                    }, session.verification_code);
                    filmed ||= video;
                } catch (error) {
                    failure = apiErrorMessage(error, t, t('properties.new.photoFailed'));
                }
            }
            setSending({ done: i + 1, total: files.length });
        }
        await reload().catch(() => {});
        setSending(null);
        if (failure) toast.error(failure);
    };

    const missing = roomsWithoutPhoto(rooms, photos);
    const spaces = photoSpaces(rooms.flatMap((room, i) => (room.status === 'occupied' ? [] : [i]))).filter((space) => space !== 'other');
    const picker = (label: string, space: string | null, todo: boolean) => (
        <label key={space ?? 'any'} className={`${buttonClasses(todo ? 'primary' : 'secondary')} cursor-pointer focus-within:ring-2 focus-within:ring-gold ${sending ? 'pointer-events-none opacity-50' : ''}`}>
            <Camera className="h-4 w-4" aria-hidden="true" />
            {label}
            <input
                type="file" multiple accept="image/*,video/*" className="sr-only" disabled={!!sending}
                onChange={(e) => {
                    const files = Array.from(e.target.files ?? []);
                    e.target.value = '';
                    if (files.length) add(files, space);
                }}
            />
        </label>
    );

    return (
        <div className="space-y-6">
            <Hint>{t(rooms.length ? 'properties.new.photosHelpRooms' : 'properties.new.photosHelp')}</Hint>
            <div className="flex flex-wrap gap-3">
                {!rooms.length && picker(t('properties.new.addPhotos'), null, !photos.length)}
                {spaces.map((space) => picker(photoSpaceName(t, space), space, missing.includes(bedroomOf(space) ?? -1)))}
                {rooms.length > 0 && picker(t('properties.new.otherRooms'), null, false)}
            </div>
            <p role="status" className="text-sm font-semibold text-zinc-950 empty:hidden">
                {sending && t('properties.new.sendingPhotos', { done: sending.done, total: sending.total })}
            </p>
            <details className="rounded-[1.75rem] border border-gold-line bg-gold-wash px-5 py-3">
                <summary className="min-h-11 cursor-pointer py-2 font-semibold text-zinc-950">{t('photoGuide.howTo')}</summary>
                <PhotoTips of="before" className="mt-2" />
                <div className="mt-5 grid gap-5 pb-3 sm:grid-cols-2">
                    {[...new Set([...spaces, 'video'].map((space) => space.split(':')[0]))].map((topic) => (
                        <div key={topic}>
                            <h4 className="mb-2 font-semibold text-zinc-950">{topic === 'video' ? t('photoGuide.video') : topic === 'bedroom' ? t('walkthrough.spaces.bedroom') : photoSpaceName(t, topic)}</h4>
                            <PhotoTips of={topic} />
                        </div>
                    ))}
                </div>
            </details>
            {photos.length > 0 && <PhotoManager propertyId={propertyId} photos={photos} onChange={onPhotos} />}

            <section className="rounded-[1.75rem] border border-zinc-200 p-5">
                <h3 className="text-xl text-zinc-950">{t('properties.new.onSite')}</h3>
                <p className="mt-1 text-sm text-zinc-600">{t('properties.new.onSiteHelp')}</p>
                <a href={captureUrl} target="_blank" rel="noopener" className={buttonClasses('secondary', 'mt-4 lg:hidden')}>{t('properties.new.openCapture')}</a>
                <details className="mt-2 hidden lg:block">
                    <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-gold-text">{t('properties.new.showCode')}</summary>
                    <QRCodeDisplay verificationCode={session.verification_code} captureUrl={captureUrl} expiresAt={session.expires_at} />
                </details>
            </section>
        </div>
    );
}

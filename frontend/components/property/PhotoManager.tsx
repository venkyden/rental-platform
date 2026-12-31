'use client';

import { useState } from 'react';
import { ArrowLeft, ArrowRight, Play, Trash2 } from 'lucide-react';
import { apiClient } from '@/lib/api';
import { resolveMediaUrl } from '@/lib/mediaUrl';
import { useLanguage } from '@/lib/LanguageContext';
import { useToast } from '@/lib/ToastContext';

export interface ListingPhoto {
    url: string;
    media_type?: string;
    room_label?: string;
    room_index?: number | null;
}

/** The room's name in the reader's language; the label was saved in the landlord's. */
export const roomName = (photo: { room_label?: string; room_index?: number | null }, t: (key: string, vars?: any) => string) =>
    typeof photo.room_index === 'number' ? t('property.create.layout.bedroomTitle', { number: photo.room_index + 1 }) : photo.room_label;

/** Old listings hold plain links, or `{ urls: [...] }`, instead of photo records. */
export function listingPhotos(raw: any): ListingPhoto[] {
    const list = Array.isArray(raw) ? raw : raw?.urls ?? [];
    return list.map((photo: any) => (typeof photo === 'string' ? { url: photo } : photo));
}

const isVideo = (photo: ListingPhoto) =>
    photo.media_type === 'video' || /\.(mp4|mov|webm|m4v|avi|3gp)$|\/video\/|video_/i.test(photo.url || '');

const ACTION = 'w-10 h-10 rounded-full flex items-center justify-center text-zinc-700 hover:bg-zinc-100 disabled:opacity-30';

interface Props {
    propertyId: string;
    photos: ListingPhoto[];
    onChange: (photos: ListingPhoto[]) => void;
}

export default function PhotoManager({ propertyId, photos, onChange }: Props) {
    const { t } = useLanguage();
    const toast = useToast();
    const [busy, setBusy] = useState(false);

    const save = async (request: Promise<{ data: { photos: ListingPhoto[] } }>) => {
        setBusy(true);
        try {
            onChange(listingPhotos((await request).data.photos));
        } catch (error: any) {
            const last = error.response?.data?.detail === 'last_photo_of_published_listing';
            toast.error(t(`properties.edit.mediaSection.${last ? 'lastPhoto' : 'changeFailed'}`));
        } finally {
            setBusy(false);
        }
    };

    const move = (from: number, to: number) => {
        const order = photos.map((photo) => photo.url);
        order.splice(to, 0, ...order.splice(from, 1));
        void save(apiClient.client.put(`/properties/${propertyId}/photos`, { order }));
    };

    const remove = (url: string) => {
        if (!confirm(t('properties.edit.mediaSection.removeConfirm'))) return;
        void save(apiClient.client.delete(`/properties/${propertyId}/photos`, { params: { url } }));
    };

    const cover = photos.findIndex((photo) => !isVideo(photo));

    return (
        <ul className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-left">
            {photos.map((photo, i) => {
                const label = (action: string) => t(`properties.edit.mediaSection.${action}`, { number: i + 1 });
                return (
                    <li key={photo.url} className="rounded-2xl overflow-hidden bg-white border border-zinc-200">
                        <div className="aspect-square relative bg-zinc-100">
                            {isVideo(photo) ? (
                                <>
                                    <video src={resolveMediaUrl(photo)} className="w-full h-full object-cover" muted playsInline preload="metadata" />
                                    <Play className="absolute inset-0 m-auto w-8 h-8 text-white fill-white" aria-hidden />
                                </>
                            ) : (
                                <img src={resolveMediaUrl(photo)} alt={roomName(photo, t) || `Photo ${i + 1}`} className="w-full h-full object-cover" />
                            )}
                            {i === cover && (
                                <span className="absolute top-2 left-2 px-2 py-1 rounded-full bg-zinc-900 text-white text-xs font-bold">
                                    {label('cover')}
                                </span>
                            )}
                            {roomName(photo, t) && (
                                <span className="absolute bottom-0 inset-x-0 bg-black/60 px-2 py-1 text-xs font-bold text-white truncate">
                                    {roomName(photo, t)}
                                </span>
                            )}
                        </div>
                        <div className="flex justify-between p-1">
                            <button type="button" className={ACTION} disabled={busy || i === 0} aria-label={label('earlier')} onClick={() => move(i, i - 1)}>
                                <ArrowLeft className="w-4 h-4" />
                            </button>
                            <button type="button" className={`${ACTION} hover:text-red-600`} disabled={busy} aria-label={label('remove')} onClick={() => remove(photo.url)}>
                                <Trash2 className="w-4 h-4" />
                            </button>
                            <button type="button" className={ACTION} disabled={busy || i === photos.length - 1} aria-label={label('later')} onClick={() => move(i, i + 1)}>
                                <ArrowRight className="w-4 h-4" />
                            </button>
                        </div>
                    </li>
                );
            })}
        </ul>
    );
}

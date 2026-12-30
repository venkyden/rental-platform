'use client';

import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { apiClient } from '@/lib/api';
import { useLanguage } from '@/lib/LanguageContext';

/** A private photo: it needs the login header, which a plain image address can't send. */
export function InventoryPhoto({ reportId, photoId, label, onDelete }: { reportId: string; photoId: string; label: string; onDelete: () => void }) {
    const { t } = useLanguage();
    const [src, setSrc] = useState('');
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        let url = '';
        let gone = false;
        apiClient.client.get(`/inventory/${reportId}/photos/${photoId}`, { responseType: 'blob' })
            .then(({ data }) => {
                if (gone) return;
                url = URL.createObjectURL(data);
                setSrc(url);
            })
            .catch(() => setFailed(true));
        return () => {
            gone = true;
            if (url) URL.revokeObjectURL(url);
        };
    }, [reportId, photoId]);

    return (
        <div className="relative h-24 w-24 overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-100">
            {/* eslint-disable-next-line @next/next/no-img-element -- a local object URL, nothing to optimise */}
            {src && <img src={src} alt={label} className="h-full w-full object-cover" />}
            {failed && <span className="block p-2 text-xs text-zinc-600">{t('inventory.photos.failed')}</span>}
            <button
                type="button" onClick={onDelete} aria-label={t('inventory.photos.delete', { what: label })}
                className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
            >
                <span className="rounded-full bg-white p-1.5 text-zinc-800 shadow"><Trash2 className="h-3.5 w-3.5" aria-hidden="true" /></span>
            </button>
        </div>
    );
}

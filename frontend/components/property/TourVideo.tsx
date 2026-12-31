'use client';

import { useState } from 'react';
import { useLanguage } from '@/lib/LanguageContext';

/** The filmed tour. Recent phones film in a format that some computers can't play: those get a link instead. */
export default function TourVideo({ src, className }: { src: string; className: string }) {
    const { t } = useLanguage();
    const [unplayable, setUnplayable] = useState(false);

    if (unplayable) {
        return (
            <div role="status" className="rounded-[2rem] bg-zinc-100 px-6 py-8 text-center text-zinc-700">
                <p>{t('property.videoUnplayable')}</p>
                <a href={src} download target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-11 items-center font-semibold text-gold-ink underline underline-offset-4">
                    {t('property.videoDownload')}
                </a>
            </div>
        );
    }
    return (
        <video
            src={src}
            aria-label={t('property.videoTour')}
            className={className}
            controls
            playsInline
            preload="metadata"
            onError={() => setUnplayable(true)}
            // Some browsers play only the sound of a format they don't know.
            onLoadedMetadata={(e) => { if (!e.currentTarget.videoWidth) setUnplayable(true); }}
        />
    );
}

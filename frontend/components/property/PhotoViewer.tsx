'use client';

import { useEffect, useRef, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { useLanguage } from '@/lib/LanguageContext';

interface Props {
    src: string;
    alt: string;
    onClose: () => void;
    /** Left out when there is only one photo. */
    onStep?: (by: 1 | -1) => void;
}

const LEVELS = [1, 1.5, 2, 3, 4];
const button = 'flex h-12 w-12 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80 disabled:opacity-40';

/** One photo on the whole screen, with zoom. Once enlarged, it is moved by scrolling. */
export default function PhotoViewer({ src, alt, onClose, onStep }: Props) {
    const { t } = useLanguage();
    const dialog = useRef<HTMLDialogElement>(null);
    const area = useRef<HTMLDivElement>(null);
    const [level, setLevel] = useState(0);

    useEffect(() => { dialog.current?.showModal(); }, []);
    useEffect(() => { setLevel(0); }, [src]);
    useEffect(() => {
        const box = area.current;
        if (!box) return;
        box.scrollLeft = (box.scrollWidth - box.clientWidth) / 2;
        box.scrollTop = (box.scrollHeight - box.clientHeight) / 2;
    }, [level, src]);

    const size = `${LEVELS[level] * 100}%`;
    return (
        <dialog
            ref={dialog}
            onClose={onClose}
            onKeyDown={(e) => {
                if (e.key === 'ArrowRight' && level === 0) onStep?.(1);
                if (e.key === 'ArrowLeft' && level === 0) onStep?.(-1);
            }}
            aria-label={alt}
            className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-zinc-950 p-0"
        >
            <div ref={area} className="h-full w-full overflow-auto">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                    src={src}
                    alt={alt}
                    onClick={() => setLevel(level === 0 ? 2 : 0)}
                    style={{ width: size, height: size }}
                    className={`max-w-none object-contain ${level === 0 ? 'cursor-zoom-in' : 'cursor-zoom-out'}`}
                />
            </div>
            <div className="fixed right-4 top-4 flex gap-2">
                <button type="button" className={button} disabled={level === 0} onClick={() => setLevel(level - 1)} aria-label={t('property.media.zoomOut')}><Minus className="h-5 w-5" /></button>
                <button type="button" className={button} disabled={level === LEVELS.length - 1} onClick={() => setLevel(level + 1)} aria-label={t('property.media.zoomIn')}><Plus className="h-5 w-5" /></button>
                <button type="button" className={button} onClick={() => dialog.current?.close()} aria-label={t('property.media.close')}><X className="h-5 w-5" /></button>
            </div>
            {onStep && (
                <div className="fixed bottom-4 right-4 flex gap-2">
                    <button type="button" className={button} onClick={() => onStep(-1)} aria-label={t('property.media.previous')}>←</button>
                    <button type="button" className={button} onClick={() => onStep(1)} aria-label={t('property.media.next')}>→</button>
                </div>
            )}
        </dialog>
    );
}

'use client';

import { RotateCcw, Trash2 } from 'lucide-react';
import { useLanguage } from '@/lib/LanguageContext';
import { isVideoFile } from '@/lib/mediaFile';

const ACTION = 'inline-flex min-h-11 flex-1 items-center justify-center gap-2 text-sm font-semibold text-zinc-800 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold';

/** What was just taken, before it is sent: each one can be taken again or dropped. */
export function MediaReview({ files, urls, onRetake, onRemove }: {
    files: File[];
    urls: string[];
    onRetake: (index: number) => void;
    onRemove: (index: number) => void;
}) {
    const { t } = useLanguage();
    return (
        <ul className="space-y-5">
            {files.map((file, i) => {
                const video = isVideoFile(file);
                const name = video ? t('photoGuide.video') : t('photoGuide.photoNumber', { number: i + 1 });
                return (
                    <li key={urls[i]} className="overflow-hidden rounded-[1.75rem] border border-zinc-200 bg-white">
                        {video
                            ? <video src={urls[i]} className="max-h-[60vh] w-full bg-zinc-950 object-contain" controls playsInline muted />
                            // eslint-disable-next-line @next/next/no-img-element -- a local object URL, nothing to optimise
                            : <img src={urls[i]} className="max-h-[60vh] w-full bg-zinc-100 object-contain" alt={name} />}
                        <div className="flex divide-x divide-zinc-200">
                            <button type="button" className={ACTION} aria-label={t('photoGuide.retakeWhat', { what: name })} onClick={() => onRetake(i)}>
                                <RotateCcw className="h-4 w-4" aria-hidden="true" />{t('photoGuide.retake')}
                            </button>
                            <button type="button" className={ACTION} aria-label={t('photoGuide.removeWhat', { what: name })} onClick={() => onRemove(i)}>
                                <Trash2 className="h-4 w-4" aria-hidden="true" />{t('photoGuide.remove')}
                            </button>
                        </div>
                    </li>
                );
            })}
        </ul>
    );
}

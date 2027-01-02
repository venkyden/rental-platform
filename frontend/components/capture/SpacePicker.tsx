'use client';

import { CheckCircle2, ChevronRight, Video } from 'lucide-react';
import { useLanguage } from '@/lib/LanguageContext';
import { photoSpaceName } from '@/lib/photoSpaces';

const ROW = 'flex min-h-16 w-full items-center justify-between gap-4 rounded-[1.5rem] border border-zinc-200 bg-white px-5 py-4 text-left transition-colors hover:border-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold';

/** How many photos a part of the home has, in words. */
export function PhotoCount({ count, needed = false }: { count: number; needed?: boolean }) {
    const { t } = useLanguage();
    if (count) return <>{count === 1 ? t('photoGuide.onePhoto') : t('photoGuide.photos', { count })}</>;
    return <>{t(needed ? 'photoGuide.needed' : 'photoGuide.optional')}</>;
}

/** The home part by part: what has its photos, what is still to do. */
export function SpacePicker({ spaces, taken, needed, hasVideo, onPick }: {
    spaces: string[];
    taken: Record<string, number>;
    needed: string[];
    hasVideo: boolean;
    onPick: (space: string) => void;
}) {
    const { t } = useLanguage();
    return (
        <ul className="space-y-3" data-testid="photo-spaces">
            {spaces.map((space) => {
                const count = taken[space] ?? 0;
                return (
                    <li key={space}>
                        <button type="button" onClick={() => onPick(space)} className={ROW}>
                            <span>
                                <span className="block font-semibold text-zinc-950">{photoSpaceName(t, space)}</span>
                                <span className={`block text-sm ${needed.includes(space) ? 'font-semibold text-gold-text' : 'text-zinc-600'}`}><PhotoCount count={count} needed={needed.includes(space)} /></span>
                            </span>
                            {count ? <CheckCircle2 className="h-5 w-5 shrink-0 text-gold-ink" aria-hidden="true" /> : <ChevronRight className="h-5 w-5 shrink-0 text-zinc-500" aria-hidden="true" />}
                        </button>
                    </li>
                );
            })}
            <li>
                <button type="button" onClick={() => onPick('video')} disabled={hasVideo} className={`${ROW} disabled:opacity-60`}>
                    <span>
                        <span className="block font-semibold text-zinc-950">{t('photoGuide.video')}</span>
                        <span className="block text-sm text-zinc-600">{t(hasVideo ? 'photoGuide.videoAdded' : 'photoGuide.videoWhy')}</span>
                    </span>
                    <Video className="h-5 w-5 shrink-0 text-zinc-500" aria-hidden="true" />
                </button>
            </li>
        </ul>
    );
}

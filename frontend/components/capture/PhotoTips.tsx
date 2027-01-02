'use client';

import { Check } from 'lucide-react';
import { useLanguage } from '@/lib/LanguageContext';

/** How to photograph one part of the home, or the whole of it (`before`, `video`). */
export function PhotoTips({ of, className = '' }: { of: string; className?: string }) {
    const { t } = useLanguage();
    const topic = of.split(':')[0];
    return (
        <ul className={`space-y-2.5 ${className}`} data-testid={`tips-${topic}`}>
            {['one', 'two', 'three'].map((n) => (
                <li key={n} className="flex items-start gap-3 text-[15px] leading-relaxed text-zinc-700">
                    <Check className="mt-1 h-4 w-4 shrink-0 text-gold-ink" aria-hidden="true" />
                    <span>{t(`photoGuide.tips.${topic}.${n}`)}</span>
                </li>
            ))}
        </ul>
    );
}

/** A plan of the room seen from above: where to stand, and what the photo takes in. */
export function WhereToStand({ space }: { space: string }) {
    const { t } = useLanguage();
    const topic = space.split(':')[0];
    if (topic === 'other') return null;
    const fromDoor = topic === 'kitchen' || topic === 'bathroom';
    return (
        <figure className="rounded-[1.75rem] border border-gold-line bg-gold-wash p-4">
            <svg viewBox="0 0 240 140" className="mx-auto w-full max-w-xs" aria-hidden="true">
                <rect x="20" y="12" width="200" height="112" fill="#fff" stroke="#3f3a33" strokeWidth="4" />
                <line x1="90" y1="12" x2="160" y2="12" stroke="#9cc4dd" strokeWidth="6" />
                <line x1="40" y1="124" x2="76" y2="124" stroke="#fff" strokeWidth="6" />
                <path d={fromDoor ? 'M58 124 L32 14 L218 14 L218 84 Z' : 'M30 114 L30 14 L218 14 L218 114 Z'} fill="#b8862d" opacity="0.18" />
                {fromDoor ? (
                    <rect x="176" y="20" width="38" height="98" rx="3" fill="none" stroke="#8a8378" strokeWidth="2" />
                ) : (
                    <>
                        <rect x="146" y="28" width="66" height="44" rx="5" fill="none" stroke="#8a8378" strokeWidth="2" />
                        <rect x="196" y="32" width="12" height="36" rx="3" fill="none" stroke="#8a8378" strokeWidth="2" />
                    </>
                )}
                <circle cx={fromDoor ? 58 : 34} cy={fromDoor ? 124 : 110} r="8" fill="#8a5f12" />
            </svg>
            <figcaption className="mt-2 text-center text-sm font-semibold text-zinc-800">{t(`photoGuide.stand.${fromDoor ? 'door' : 'corner'}`)}</figcaption>
        </figure>
    );
}

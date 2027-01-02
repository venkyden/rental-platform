"use client";

import Link from 'next/link';
import RoomivoBrand from './RoomivoBrand';
import { useLanguage } from '@/lib/LanguageContext';
import { usePathname } from 'next/navigation';

export default function GlobalFooter() {
    const { t, language } = useLanguage();
    const pathname = usePathname();
    const currentYear = new Date().getFullYear();

    // Hide on landing as it has its own hero-driven navigation/footer
    if (pathname === '/' || pathname === '/fr' || pathname === '/en') return null;

    // The app footer in the landing's quiet style: paper, a hairline rule,
    // sentence-case links in zinc-700 (well above 4.5:1 on paper).
    const linkClass = 'inline-flex min-h-11 items-center text-sm text-zinc-700 transition-colors hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold rounded-sm';

    return (
        <footer className="relative z-10 border-t border-zinc-200 bg-paper">
            <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
                <div className="flex flex-col items-start justify-between gap-8 lg:flex-row">
                    <div className="space-y-3">
                        <RoomivoBrand variant="wordmark" size="sm" />
                        <p className="max-w-xs font-display text-base italic text-gold-text">
                            {t('landing.footer.slogan', undefined, 'Rent securely in France')}
                        </p>
                    </div>

                    <div className="grid grid-cols-2 gap-x-12 gap-y-6 sm:gap-x-16">
                        <div>
                            <h2 className="font-sans text-sm font-semibold tracking-normal text-zinc-950">{t('landing.footer.legal')}</h2>
                            <ul className="mt-1">
                                <li>
                                    <Link href="/legal/terms" className={linkClass}>
                                        {t('legal.terms.title')}
                                    </Link>
                                </li>
                                <li>
                                    <Link href="/legal/privacy" className={linkClass}>
                                        {t('legal.privacy.title')}
                                    </Link>
                                </li>
                                <li>
                                    <Link href="/legal/mentions-legales" className={linkClass}>
                                        {t('legal.notice.title')}
                                    </Link>
                                </li>
                            </ul>
                        </div>

                        <div>
                            <h2 className="font-sans text-sm font-semibold tracking-normal text-zinc-950">{t('landing.footer.support')}</h2>
                            <ul className="mt-1">
                                <li>
                                    <Link href="/support" className={linkClass}>
                                        {t('globalFooter.help')}
                                    </Link>
                                </li>
                                <li>
                                    <Link href={`/blog/${language}`} className={linkClass}>
                                        Blog
                                    </Link>
                                </li>
                                <li>
                                    <button
                                        type="button"
                                        onClick={() => window.dispatchEvent(new CustomEvent('open-cookie-settings'))}
                                        className={`${linkClass} cursor-pointer text-left`}
                                    >
                                        {t('cookies.open')}
                                    </button>
                                </li>
                            </ul>
                        </div>
                    </div>
                </div>

                <p className="mt-8 border-t border-zinc-200 pt-6 text-[13px] text-zinc-600">
                    &copy; {currentYear} Roomivo · {t('globalFooter.rights')}
                </p>
            </div>
        </footer>
    );
}

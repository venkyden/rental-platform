import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowUpRight } from 'lucide-react';
import PremiumLayout from '@/components/PremiumLayout';
import BlogLanguage from '@/components/blog/BlogLanguage';
import { CHECKED, isBlogLanguage, type Reading, type Side, SIDES } from '@/lib/blog';
import { frenchTypography } from '@/lib/frenchTypography';
import type { Language } from '@/lib/i18n';

interface PageProps { params: Promise<{ lang: string }> }

export const dynamicParams = false;
export const generateStaticParams = () => [{ lang: 'fr' }, { lang: 'en' }];

const COPY = {
    fr: {
        title: 'À lire avant de louer',
        intro: "Nous n'avons pas écrit ces pages. Nous les avons choisies et rangées pour vous : des services publics, des universités et la presse.",
        description: "Les bonnes sources pour louer en France, pour les locataires et les propriétaires : services publics, universités et presse.",
        choose: 'Choisir un côté',
        source: 'Source :',
        pageIn: { fr: 'en français', en: 'en anglais' },
        checked: 'Liens vérifiés le',
        note: "Informations générales, et non un conseil juridique. Ces sites ne sont pas liés à Roomivo. Pour votre situation, l'ADIL de votre département répond gratuitement.",
        other: 'Read this page in English',
        locale: 'fr-FR',
    },
    en: {
        title: 'Read this before you rent',
        intro: 'We did not write these pages. We chose them and sorted them for you: public services, universities and the press.',
        description: 'The right sources for renting in France, for tenants and landlords: public services, universities and the press.',
        choose: 'Choose a side',
        source: 'Source:',
        pageIn: { fr: 'in French', en: 'in English' },
        checked: 'Links last checked on',
        note: 'General information, not legal advice. These sites are not connected to Roomivo. For your own situation, your local ADIL answers free of charge.',
        other: 'Lire cette page en français',
        locale: 'en-GB',
    },
} as const;

const textIn = (lang: Language) => (text: string) => (lang === 'fr' ? frenchTypography(text) : text);

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
    const { lang } = await params;
    if (!isBlogLanguage(lang)) return {};
    const { title, description } = COPY[lang];
    return {
        title,
        description,
        alternates: { canonical: `/blog/${lang}`, languages: { fr: '/blog/fr', en: '/blog/en', 'x-default': '/blog/fr' } },
        openGraph: { title, description, type: 'website', url: `/blog/${lang}`, locale: lang === 'fr' ? 'fr_FR' : 'en_US', images: ['/opengraph-image'] },
        twitter: { card: 'summary_large_image', title, description, images: ['/opengraph-image'] },
    };
}

export default async function BlogPage({ params }: PageProps) {
    const { lang } = await params;
    if (!isBlogLanguage(lang)) notFound();
    const copy = COPY[lang];
    const say = textIn(lang);
    const other = lang === 'fr' ? 'en' : 'fr';

    return (
        <PremiumLayout>
            <BlogLanguage key={lang} lang={lang} />
            <div lang={lang} data-testid="blog">
                <header className="max-w-3xl">
                    <h1 className="text-ink">{say(copy.title)}</h1>
                    <p className="mt-4 text-lg text-zinc-700 sm:text-xl">{say(copy.intro)}</p>
                    <nav aria-label={copy.choose} className="mt-7 flex flex-wrap gap-3">
                        {SIDES.map((side) => (
                            <a key={side.id} href={`#${side.id}`} className="inline-flex min-h-11 items-center rounded-full border border-ink px-5 font-semibold text-ink hover:bg-ink hover:text-white">{side.name[lang]}</a>
                        ))}
                    </nav>
                </header>
                {SIDES.map((side) => <SideSection key={side.id} side={side} lang={lang} />)}
                <footer className="mt-16 border-t border-zinc-300 pt-6 text-zinc-700">
                    <p className="max-w-3xl text-zinc-700">{say(copy.note)}</p>
                    <p className="mt-3 text-zinc-700">
                        {copy.checked} <time dateTime={CHECKED}>{new Date(CHECKED).toLocaleDateString(copy.locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}</time>.{' '}
                        <Link href={`/blog/${other}`} hrefLang={other} lang={other} className="font-semibold text-ink underline underline-offset-4">{copy.other}</Link>
                    </p>
                </footer>
            </div>
        </PremiumLayout>
    );
}

function SideSection({ side, lang }: { side: Side; lang: Language }) {
    const copy = COPY[lang];
    const say = textIn(lang);
    const tenants = side.id === 'tenants';
    const quiet = tenants ? 'text-white' : 'text-ink';
    return (
        <section id={side.id} aria-labelledby={`${side.id}-title`} className="mt-14 scroll-mt-28">
            <div className={`grid items-end gap-6 rounded-[1.75rem] px-6 py-9 sm:px-10 sm:py-12 lg:grid-cols-[auto_1fr] lg:gap-14 ${tenants ? 'bg-ink' : 'bg-gold'}`}>
                <div>
                    <h2 id={`${side.id}-title`} className={`font-display text-2xl ${quiet}`}>{side.name[lang]}</h2>
                    <p className={`font-display lining-nums mt-5 whitespace-nowrap text-[clamp(3.6rem,11vw,8rem)] font-medium leading-none tracking-[-0.04em] ${tenants ? 'text-gold-bright' : 'text-ink'}`}>{say(side.figure.value[lang])}</p>
                </div>
                <div>
                    <p className={`max-w-[30em] text-xl leading-relaxed ${quiet}`}>{say(side.figure.text[lang])}</p>
                    <p className={`mt-3 ${quiet}`}>{say(copy.source)} <a href={side.figure.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">{side.figure.source}</a></p>
                </div>
            </div>
            <div className="mt-10 space-y-12">
                {side.groups.map((group) => (
                    <div key={group.title.en} className="grid gap-4 lg:grid-cols-[1fr_2.2fr] lg:gap-14">
                        <h3 className="font-display text-2xl leading-tight text-ink">{say(group.title[lang])}</h3>
                        <ul>{group.links.map((link) => <ReadingItem key={link.url.fr} link={link} lang={lang} />)}</ul>
                    </div>
                ))}
            </div>
            <div className="mt-10 flex flex-col items-start gap-4 rounded-[1.75rem] border border-gold-line bg-gold-wash px-6 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-10">
                <p className="max-w-[36em] text-lg text-ink">{say(side.roomivo.text[lang])}</p>
                <Link href={side.roomivo.href} className="shrink-0 rounded-full bg-ink px-6 py-3.5 font-semibold text-white hover:bg-zinc-800">{side.roomivo.button[lang]}</Link>
            </div>
        </section>
    );
}

function ReadingItem({ link, lang }: { link: Reading; lang: Language }) {
    const say = textIn(lang);
    const pageIn = link.pageIn[lang];
    return (
        <li className="border-t border-zinc-300 py-5">
            <a href={link.url[lang]} hrefLang={pageIn} target="_blank" rel="noopener noreferrer" className="group inline-flex items-start gap-2 text-xl font-semibold leading-snug text-ink underline decoration-gold decoration-2 underline-offset-4 hover:decoration-ink">
                <span lang={pageIn}>{pageIn === 'fr' ? frenchTypography(link.title[lang]) : link.title[lang]}</span>
                <ArrowUpRight className="mt-1 h-5 w-5 flex-none" aria-hidden="true" />
            </a>
            <p className="mt-2 text-lg text-zinc-700">{say(link.note[lang])}</p>
            <p className="mt-1 text-[15px] text-zinc-600">{[link.source, link.date?.[lang], COPY[lang].pageIn[pageIn]].filter(Boolean).join(' · ')}</p>
        </li>
    );
}

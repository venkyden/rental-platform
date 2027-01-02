import type { Language } from '../i18n';

type Text = Record<Language, string>;

export interface Reading {
    /** The source's own title; a second one only when the source has an English page. */
    title: Text;
    source: string;
    url: Text;
    /** The language of the page each reader lands on. */
    pageIn: Record<Language, Language>;
    /** One line: what the reader will find there. It must match the page. */
    note: Text;
    /** Publication date, for press articles and studies. */
    date?: Text;
}

export interface Side {
    id: 'tenants' | 'landlords';
    name: Text;
    figure: { value: Text; text: Text; source: string; url: string };
    groups: { title: Text; links: Reading[] }[];
    roomivo: { text: Text; button: Text; href: string };
}

export const inFrench = (url: string) => ({ url: { fr: url, en: url }, pageIn: { fr: 'fr', en: 'fr' } as const });
/** Service Public translates its pages automatically. */
export const servicePublic = (sheet: string) => {
    const url = `https://www.service-public.gouv.fr/particuliers/vosdroits/${sheet}`;
    return { source: 'Service Public', url: { fr: url, en: `${url}?lang=en` }, pageIn: { fr: 'fr', en: 'en' } as const };
};

export const allowedPapers = servicePublic('F1169');
export const visale = servicePublic('F33453');
export const deposit = servicePublic('F31269');

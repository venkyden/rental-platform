import type { Language } from './i18n';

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

/** When every link was last opened and checked (YYYY-MM-DD). */
export const CHECKED = '2027-01-02';

export const isBlogLanguage = (lang: string): lang is Language => lang === 'fr' || lang === 'en';

const inFrench = (url: string) => ({ url: { fr: url, en: url }, pageIn: { fr: 'fr', en: 'fr' } as const });
/** Service Public translates its pages automatically. */
const servicePublic = (sheet: string) => {
    const url = `https://www.service-public.gouv.fr/particuliers/vosdroits/${sheet}`;
    return { source: 'Service Public', url: { fr: url, en: `${url}?lang=en` }, pageIn: { fr: 'fr', en: 'en' } as const };
};

const allowedPapers = servicePublic('F1169');
const visale = servicePublic('F33453');
const deposit = servicePublic('F31269');
const internationalStudents = 'https://www.enseignementsup-recherche.gouv.fr/sites/default/files/2026-11/NF%20Mobilit%C3%A9%20internationale%202025-26.pdf';

const tenants: Side = {
    id: 'tenants',
    name: { fr: 'Vous cherchez un logement', en: 'You are looking for a home' },
    figure: {
        value: { fr: '0 €', en: '€0' },
        text: {
            fr: "C'est ce qu'un propriétaire ou une agence peut vous réclamer avant la signature du bail. Même pour « réserver ».",
            en: 'What a landlord or an agency may ask you for before the lease is signed. Even to “reserve”.',
        },
        source: 'Service Public',
        url: allowedPapers.url.fr,
    },
    groups: [
        {
            title: { fr: 'Ça arrive à des gens prudents', en: 'It happens to careful people' },
            links: [
                {
                    ...inFrench('https://www.ici.fr/infos/societe/des-prejudices-de-5-00-a-1-500-euros-les-arnaques-locatives-en-ligne-enregistrent-une-hausse-de-pres-de-30-9741261'),
                    title: { fr: 'Les arnaques locatives en ligne enregistrent une hausse de près de 30 %', en: 'Les arnaques locatives en ligne enregistrent une hausse de près de 30 %' },
                    source: 'ICI, Radio France',
                    date: { fr: 'août 2026', en: 'August 2026' },
                    note: {
                        fr: "Une étudiante à Paris, une visite virtuelle convaincante, deux mois de dépôt versés. Puis plus de réponse.",
                        en: 'A student in Paris, a convincing virtual tour, two months of deposit paid. Then silence.',
                    },
                },
                {
                    ...inFrench('https://france3-regions.franceinfo.fr/normandie/logements-etudiants-on-m-a-vole-1-200-euros-alors-que-j-ai-ete-tres-vigilante-comment-eviter-les-arnaques-3193098.html'),
                    title: { fr: "« On m'a volé 1 200 euros »", en: "« On m'a volé 1 200 euros »" },
                    source: 'France 3 Normandie',
                    date: { fr: 'juillet 2025', en: 'July 2025' },
                    note: {
                        fr: "Le témoignage d'une étudiante qui pensait avoir fait attention à tout, et des conseils pour chercher.",
                        en: 'The account of a student who thought she had been careful about everything, with advice for your search.',
                    },
                },
                {
                    ...inFrench('https://www.franceinfo.fr/economie/immobilier/on-voit-que-ca-ne-correspond-pas-du-tout-aux-photos-les-arnaques-aux-fausses-annonces-de-location-se-multiplient_8191106.html'),
                    title: { fr: '« On voit que ça ne correspond pas du tout aux photos »', en: '« On voit que ça ne correspond pas du tout aux photos »' },
                    source: 'franceinfo',
                    date: { fr: 'septembre 2026', en: 'September 2026' },
                    note: {
                        fr: 'Un reportage sur les fausses annonces qui se multiplient à la rentrée universitaire.',
                        en: 'A report on the fake ads that multiply when the university year begins.',
                    },
                },
            ],
        },
        {
            title: { fr: 'Avant de payer', en: 'Before you pay' },
            links: [
                {
                    ...servicePublic('F34092'),
                    title: { fr: 'Arnaques à la location immobilière sur internet', en: 'Real estate rental scams on the internet' },
                    note: { fr: "Les signes d'une fausse annonce, et les démarches une par une.", en: 'The signs of a fake ad, and what to do, step by step.' },
                },
                {
                    ...inFrench('https://www.cybermalveillance.gouv.fr/tous-nos-contenus/fiches-reflexes/arnaques-location-immobiliere'),
                    title: { fr: "Comment réagir en cas d'arnaque à la location immobilière ?", en: "Comment réagir en cas d'arnaque à la location immobilière ?" },
                    source: 'Cybermalveillance.gouv.fr',
                    note: {
                        fr: 'Comment les escrocs procèdent. Certains font même visiter un logement loué pour la journée.',
                        en: 'How scammers work. Some even show you round a home they have rented for the day.',
                    },
                },
                {
                    ...deposit,
                    title: { fr: "Dépôt de garantie dans un bail d'habitation", en: 'Security deposit in a residential lease' },
                    note: { fr: 'Le montant maximum, le délai pour le rendre et la pénalité en cas de retard.', en: 'The maximum amount, the time limit for giving it back and the penalty for being late.' },
                },
            ],
        },
        {
            title: { fr: 'Sans garant en France', en: 'Without a guarantor in France' },
            links: [
                {
                    ...visale,
                    title: { fr: 'Garantie Visale', en: 'Visale guarantee' },
                    note: { fr: "Une caution gratuite d'Action Logement. La demande se fait avant de signer le bail.", en: 'A free guarantee from Action Logement. You apply before signing the lease.' },
                },
                {
                    title: { fr: 'Tips for finding accommodation', en: 'Tips for finding accommodation' },
                    source: 'Université Grenoble Alpes',
                    url: {
                        fr: 'https://international.univ-grenoble-alpes.fr/getting-organized/accommodation/looking-for-accommodation/tips-for-finding-accommodation/',
                        en: 'https://international.univ-grenoble-alpes.fr/getting-organized/accommodation/looking-for-accommodation/tips-for-finding-accommodation/',
                    },
                    pageIn: { fr: 'en', en: 'en' },
                    note: {
                        fr: "Le bail, les charges, le garant : le système français expliqué à ceux qui arrivent de l'étranger.",
                        en: 'The lease, the charges, the guarantor: the French system explained to people coming from abroad.',
                    },
                },
            ],
        },
        {
            title: { fr: 'Si quelque chose ne va pas', en: 'If something goes wrong' },
            links: [
                {
                    ...inFrench('https://www.masecurite.interieur.gouv.fr/fr/demarches-en-ligne/thesee-arnaques-internet-plainte-en-ligne'),
                    title: { fr: 'THESEE : porter plainte en ligne', en: 'THESEE : porter plainte en ligne' },
                    source: "Ministère de l'Intérieur",
                    note: { fr: "Pour signaler une arnaque sur internet ou porter plainte sans se déplacer.", en: 'To report an online scam or file a complaint without going to a police station.' },
                },
                {
                    ...inFrench('https://www.anil.org/qui-sommes-nous/reseau-des-adil/'),
                    title: { fr: "Trouver l'ADIL de son département", en: "Trouver l'ADIL de son département" },
                    source: 'ANIL',
                    note: { fr: 'Des juristes qui répondent gratuitement à vos questions sur le logement.', en: 'Legal advisers who answer your housing questions free of charge.' },
                },
            ],
        },
    ],
    roomivo: {
        text: {
            fr: "Sur Roomivo, l'identité du propriétaire est contrôlée avant la mise en ligne de l'annonce.",
            en: "On Roomivo, a landlord's identity is checked before the ad goes online.",
        },
        button: { fr: 'Voir les logements', en: 'See the homes' },
        href: '/search',
    },
};

const landlords: Side = {
    id: 'landlords',
    name: { fr: 'Vous louez un logement', en: 'You have a home to let' },
    figure: {
        value: { fr: '352 800', en: '352,800' },
        text: {
            fr: 'étudiants venus de l\'étranger sont inscrits en France en 2025-2026. 7 % de plus en un an, 27 % de plus en cinq ans. Tous ont besoin d\'un toit.',
            en: 'students from abroad are enrolled in France in 2025-2026. Up 7% in one year and 27% in five. They all need a roof.',
        },
        source: "Ministère de l'Enseignement supérieur",
        url: internationalStudents,
    },
    groups: [
        {
            title: { fr: 'Un marché qui grandit', en: 'A market that is growing' },
            links: [
                {
                    ...inFrench(internationalStudents),
                    title: { fr: "Les effectifs d'étudiants étrangers en mobilité internationale en 2025-2026", en: "Les effectifs d'étudiants étrangers en mobilité internationale en 2025-2026" },
                    source: "Ministère de l'Enseignement supérieur",
                    date: { fr: 'novembre 2026', en: 'November 2026' },
                    note: { fr: "Deux pages : combien ils sont, d'où ils viennent et dans quelles régions ils s'installent.", en: 'Two pages: how many they are, where they come from and which regions they move to.' },
                },
                {
                    ...inFrench('https://www.letudiant.fr/lifestyle/logement_2/un-etudiant-sur-trois-est-en-situation-de-mal-logement-selon-la-fage.html'),
                    title: { fr: 'Crise du logement : un étudiant sur trois est mal logé', en: 'Crise du logement : un étudiant sur trois est mal logé' },
                    source: "L'Etudiant",
                    date: { fr: 'février 2026', en: 'February 2026' },
                    note: {
                        fr: 'Une enquête de la Fage : près de la moitié des étudiants étrangers parlent de refus répétés, de vérifications sans fin ou de remarques hostiles.',
                        en: 'A survey by the student union Fage: nearly half of foreign students report repeated refusals, endless checks or hostile remarks.',
                    },
                },
            ],
        },
        {
            title: { fr: "Un dossier venu d'ailleurs", en: 'A file from another country' },
            links: [
                {
                    ...allowedPapers,
                    title: { fr: 'Les justificatifs que vous pouvez demander', en: 'The documents you may ask for' },
                    note: {
                        fr: "Passeport étranger, avis d'imposition d'un autre pays : ils sont dans la liste officielle. Le reste ne se demande pas.",
                        en: 'A foreign passport, a tax notice from another country: both are on the official list. Anything off the list may not be asked for.',
                    },
                },
                {
                    ...inFrench('https://www.defenseurdesdroits.fr/sites/default/files/2025-05/ddd_guide_louer-sans-discriminer_2025_20250616_0.pdf'),
                    title: { fr: 'Guide « Louer sans discriminer »', en: 'Guide « Louer sans discriminer »' },
                    source: 'Défenseur des droits',
                    date: { fr: '2025', en: '2025' },
                    note: {
                        fr: "Ce qu'un propriétaire peut regarder, et pourquoi un garant ne se refuse pas parce qu'il vit à l'étranger.",
                        en: 'What a landlord may look at, and why a guarantor is not to be refused for living abroad.',
                    },
                },
                {
                    ...inFrench('https://www.anil.org/adil-36/toutes-nos-actualites/details/location-comment-verifier-lauthenticite-dun-avis-dimpot-fourni-par-un-locataire/'),
                    title: { fr: "Comment vérifier l'authenticité d'un avis d'impôt ?", en: "Comment vérifier l'authenticité d'un avis d'impôt ?" },
                    source: "ADIL de l'Indre",
                    note: { fr: 'Deux façons de vérifier un avis français : le service en ligne des impôts et le code 2D-Doc.', en: 'Two ways to check a French tax notice: the tax office’s online service and the 2D-Doc code.' },
                },
            ],
        },
        {
            title: { fr: 'Le loyer, même avec un garant au loin', en: 'The rent, even with a guarantor far away' },
            links: [
                {
                    ...visale,
                    title: { fr: 'Garantie Visale', en: 'Visale guarantee' },
                    note: {
                        fr: "Gratuite. Dans le privé, jusqu'à 36 mois d'impayés couverts pendant les trois premières années du bail.",
                        en: 'Free. For private homes, up to 36 months of unpaid rent covered in the first three years of the lease.',
                    },
                },
            ],
        },
        {
            title: { fr: 'Un bail à la bonne durée', en: 'A lease of the right length' },
            links: [
                {
                    ...servicePublic('F2315'),
                    title: { fr: 'Louer un logement meublé : les règles', en: 'Renting out a furnished home: the rules' },
                    note: { fr: 'Dont le bail étudiant de neuf mois, qui se termine sans congé à envoyer.', en: 'Including the nine-month student lease, which ends with no notice to send.' },
                },
                {
                    ...inFrench('https://www.anil.org/votre-besoin/louer/type-de-location/bail-mobilite/quest-ce-que-le-bail-mobilite/'),
                    title: { fr: 'Le bail mobilité', en: 'Le bail mobilité' },
                    source: 'ANIL',
                    note: { fr: "D'un à dix mois, en meublé, pour un étudiant ou une personne en mobilité professionnelle.", en: 'One to ten months, furnished, for a student or someone moving for work.' },
                },
                {
                    ...servicePublic('F31270'),
                    title: { fr: "État des lieux d'entrée", en: 'Move-in inventory' },
                    note: { fr: "Comment le faire, et ce qu'il doit contenir.", en: 'How to do it, and what it must include.' },
                },
            ],
        },
    ],
    roomivo: {
        text: {
            fr: 'Sur Roomivo, des personnes qui ne sont pas encore dans votre ville peuvent trouver votre logement. Pour les propriétaires, c\'est gratuit.',
            en: 'On Roomivo, people who are not in your town yet can find your home. For landlords, it is free.',
        },
        button: { fr: 'Publier mon logement', en: 'List my place' },
        href: '/auth/register?role=landlord',
    },
};

export const SIDES: Side[] = [tenants, landlords];

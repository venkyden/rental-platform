import { allowedPapers, inFrench, servicePublic, type Side, visale } from './sources';

const internationalStudents = 'https://www.enseignementsup-recherche.gouv.fr/sites/default/files/2026-11/NF%20Mobilit%C3%A9%20internationale%202025-26.pdf';

export const landlords: Side = {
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

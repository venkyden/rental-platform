import { allowedPapers, deposit, inFrench, servicePublic, type Side, visale } from './sources';

export const tenants: Side = {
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

'use client';

import { useLanguage } from '@/lib/LanguageContext';

const content = {
    en: {
        title: 'General Terms of Sale',
        subtitle: '(Conditions Générales de Vente — CGV)',
        updated: 'Last updated: October 2026',
        sections: [
            {
                title: '1. Scope',
                paragraphs: [
                    'These General Terms of Sale ("CGV") set out the terms that apply to any paid service offered by Roomivo ("the Platform", "we", "us") to its users ("you"). The use of the Platform itself is governed by the Terms of Use (CGU).',
                    'Today Roomivo offers no paid service. These CGV therefore describe what is free today and how a paid service would be introduced.',
                ],
            },
            {
                title: '2. Services and Prices Today',
                paragraphs: [
                    'Using Roomivo is free for tenants and landlords. Nothing on the Platform asks you for payment.',
                ],
                list: [
                    { label: 'Landlords', detail: 'Publishing a listing, filming the home, receiving applications, generating a lease from the official model and signing it electronically: free.' },
                    { label: 'Tenants', detail: 'Searching listings, applying, running the identity and income checks, messaging and booking visits: free.' },
                ],
                postList: 'Roomivo takes no commission on rent, on a deposit or on a signed lease.',
            },
            {
                title: '3. If a Paid Service Is Introduced',
                paragraphs: [
                    'Before any paid service starts, these CGV will be updated to describe it. Its price in euros, who pays it and what it covers will be shown to you before you pay anything. Nothing will be charged without your explicit confirmation, and a service you used for free will not be billed afterwards.',
                ],
            },
            {
                title: '4. Payment',
                paragraphs: [
                    'Roomivo collects no payment today and never asks for your card details. Roomivo never receives, holds or transfers rent, deposits or any other money paid between a tenant and a landlord.',
                ],
            },
            {
                title: '5. Right of Withdrawal',
                paragraphs: [
                    'If a paid service is introduced, consumers will have the 14-day right of withdrawal provided by the French Consumer Code (Articles L221-18 et seq.), except where the law excludes it. The conditions and a withdrawal form will be given to you before any payment.',
                ],
            },
            {
                title: '6. Liability',
                paragraphs: [
                    'Roomivo publishes listings and provides tools to the parties. Roomivo is not a party to any lease, does not act on behalf of a tenant or a landlord, and does not guarantee that a rental will be concluded or that a lease will be performed.',
                ],
            },
            {
                title: '7. Complaints',
                paragraphs: [
                    'You can write to contact@roomivo.eu for any complaint. We acknowledge your message within 48 hours and aim to resolve it within 15 business days. If a paid service is introduced, the consumer mediator you can turn to will be named here before it starts.',
                ],
            },
            {
                title: '8. Governing Law',
                paragraphs: [
                    'These CGV are governed by French law. In the event of a dispute, the parties agree to seek an amicable resolution before any legal proceedings, without prejudice to your rights as an EU consumer to bring proceedings before the courts of your place of residence.',
                ],
            },
            {
                title: '9. Contact',
                contact: { email: 'contact@roomivo.eu' },
            },
        ],
    },
    fr: {
        title: 'Conditions Générales de Vente',
        subtitle: '(CGV)',
        updated: 'Dernière mise à jour : octobre 2026',
        sections: [
            {
                title: '1. Objet',
                paragraphs: [
                    'Les présentes Conditions Générales de Vente (« CGV ») fixent les conditions applicables à tout service payant proposé par Roomivo (« la Plateforme », « nous ») à ses utilisateurs (« vous »). L\'utilisation de la Plateforme elle-même est régie par les Conditions Générales d\'Utilisation (CGU).',
                    'Aujourd\'hui, Roomivo ne propose aucun service payant. Les présentes CGV décrivent donc ce qui est gratuit aujourd\'hui et la manière dont un service payant serait introduit.',
                ],
            },
            {
                title: '2. Services et prix aujourd\'hui',
                paragraphs: [
                    'L\'utilisation de Roomivo est gratuite pour les locataires et les propriétaires. Rien sur la Plateforme ne vous demande de paiement.',
                ],
                list: [
                    { label: 'Propriétaires', detail: 'Publier une annonce, filmer le logement, recevoir des candidatures, générer un bail à partir du modèle officiel et le signer électroniquement : gratuit.' },
                    { label: 'Locataires', detail: 'Rechercher des annonces, candidater, effectuer les vérifications d\'identité et de revenus, échanger des messages et réserver des visites : gratuit.' },
                ],
                postList: 'Roomivo ne prend aucune commission sur le loyer, sur le dépôt de garantie ni sur un bail signé.',
            },
            {
                title: '3. Si un service payant est introduit',
                paragraphs: [
                    'Avant le lancement de tout service payant, les présentes CGV seront mises à jour pour le décrire. Son prix en euros, la personne qui le paie et ce qu\'il couvre vous seront indiqués avant tout paiement. Rien ne sera facturé sans votre confirmation expresse, et un service utilisé gratuitement ne sera pas facturé après coup.',
                ],
            },
            {
                title: '4. Paiement',
                paragraphs: [
                    'Roomivo n\'encaisse aucun paiement aujourd\'hui et ne vous demande jamais vos données de carte bancaire. Roomivo ne reçoit, ne détient ni ne transfère jamais de loyer, de dépôt de garantie ou toute autre somme versée entre un locataire et un propriétaire.',
                ],
            },
            {
                title: '5. Droit de rétractation',
                paragraphs: [
                    'Si un service payant est introduit, les consommateurs bénéficieront du droit de rétractation de 14 jours prévu par le Code de la consommation (articles L221-18 et suivants), sauf lorsque la loi l\'exclut. Les conditions et un formulaire de rétractation vous seront remis avant tout paiement.',
                ],
            },
            {
                title: '6. Responsabilité',
                paragraphs: [
                    'Roomivo publie des annonces et met des outils à la disposition des parties. Roomivo n\'est partie à aucun bail, n\'agit pour le compte ni du locataire ni du propriétaire, et ne garantit ni la conclusion d\'une location ni l\'exécution d\'un bail.',
                ],
            },
            {
                title: '7. Réclamations',
                paragraphs: [
                    'Vous pouvez écrire à contact@roomivo.eu pour toute réclamation. Nous accusons réception sous 48 heures et visons une résolution sous 15 jours ouvrés. Si un service payant est introduit, le médiateur de la consommation que vous pourrez saisir sera indiqué ici avant son lancement.',
                ],
            },
            {
                title: '8. Droit applicable',
                paragraphs: [
                    'Les présentes CGV sont régies par le droit français. En cas de litige, les parties s\'engagent à rechercher une résolution amiable avant toute procédure judiciaire, sans préjudice de vos droits en tant que consommateur européen de saisir les tribunaux de votre lieu de résidence.',
                ],
            },
            {
                title: '9. Contact',
                contact: { email: 'contact@roomivo.eu' },
            },
        ],
    },
};

type Section = (typeof content)['en']['sections'][number];

function SectionRenderer({ section }: { section: Section }) {
    return (
        <section className="mt-10">
            <h2 className="text-[1.35rem] text-zinc-950 sm:text-[1.6rem]">{section.title}</h2>

            {section.paragraphs?.map((p, i) => (
                <p key={i} className="mt-3 text-base leading-[1.75] text-zinc-700">{p}</p>
            ))}

            {'list' in section && section.list && (
                <ul className="mt-4 space-y-3 border-l-2 border-gold-line pl-4">
                    {(section.list as Array<{ label: string; detail: string }>).map((item, j) => (
                        <li key={j} className="text-base leading-[1.75] text-zinc-700">
                            <strong className="block font-semibold text-zinc-950">{item.label}</strong>
                            {item.detail}
                        </li>
                    ))}
                </ul>
            )}
            {'postList' in section && (
                <p className="mt-4 text-base leading-[1.75] text-zinc-700">{(section as { postList: string }).postList}</p>
            )}

            {'contact' in section && (section as { contact: { email: string } }).contact && (
                <p className="mt-3 text-base">
                    <a href={`mailto:${(section as { contact: { email: string } }).contact.email}`} className="border-b border-gold pb-0.5 font-semibold text-gold-text hover:text-zinc-950">
                        {(section as { contact: { email: string } }).contact.email}
                    </a>
                </p>
            )}
        </section>
    );
}

/**
 * The CGV as a calm, readable document: one column at a comfortable measure,
 * in the app's language. The shell (Navbar, legal links) comes from
 * app/legal/layout.tsx.
 */
export default function LegalPage() {
    const { language } = useLanguage();
    const t = language === 'fr' ? content.fr : content.en;

    return (
        <article className="max-w-[44rem] py-12 sm:py-16" lang={language}>
            <header className="border-b border-zinc-200 pb-6">
                <h1 className="text-zinc-950">{t.title}</h1>
                <p className="mt-3 text-base text-zinc-600">{t.subtitle}</p>
                <p className="mt-1 text-sm text-zinc-600">{t.updated}</p>
            </header>

            {t.sections.map((section, i) => (
                <SectionRenderer key={i} section={section} />
            ))}
        </article>
    );
}

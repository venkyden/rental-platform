"use client";

import { motion, Variants } from 'framer-motion';
import { useLanguage } from '@/lib/LanguageContext';
import { LEGAL_ENTITY } from '@/lib/legalEntity';

export default function MentionsLegalesPage() {
    const { t } = useLanguage();
    const entityRows = [
        { key: 'director', value: LEGAL_ENTITY.publicationDirector },
        { key: 'address', value: LEGAL_ENTITY.postalAddress },
        { key: 'phone', value: LEGAL_ENTITY.phone },
    ].filter((row) => row.value);

    const containerVariants: Variants = {
        hidden: { opacity: 0 },
        visible: {
            opacity: 1,
            transition: { staggerChildren: 0.15 }
        }
    };

    const sectionVariants: Variants = {
        hidden: { y: 20, opacity: 0 },
        visible: {
            y: 0,
            opacity: 1,
            transition: { type: 'spring', damping: 25, stiffness: 100 }
        }
    };

    return (
        <>
            <div className="max-w-[44rem] py-12 sm:py-16">
                <motion.div
                    variants={containerVariants}
                    initial="hidden"
                    animate="visible"
                    className="space-y-10"
                >
                    {/* Header */}
                    <motion.div variants={sectionVariants} className="space-y-3 border-b border-zinc-200 pb-6">
                        <div className="font-display text-lg italic text-gold-text">
                            {t('legal.notice.subtitle', undefined, 'Administrative Compliance')}
                        </div>
                        <h1 className="text-zinc-950">
                            {t('legal.notice.title')}
                        </h1>
                        <p className="text-base text-zinc-600 sm:text-lg">
                            {t('legal.notice.subtitle')}
                        </p>
                    </motion.div>

                    {/* Content Sections */}
                    <div className="space-y-10">
                        <motion.section variants={sectionVariants}>
                            <h2 className="mb-3 text-[1.35rem] text-zinc-950 sm:text-[1.6rem]">
                                {t('legal.notice.editor.title')}
                            </h2>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-zinc-600">
                                <div className="space-y-2">
                                    <p className="text-sm text-zinc-600">{t('legal.notice.editor.labels.company', undefined, 'Publisher')}</p>
                                    <p className="font-bold text-zinc-900">{t('legal.notice.editor.company')}</p>
                                </div>
                                <div className="space-y-2">
                                    <p className="text-sm text-zinc-600">{t('legal.notice.editor.labels.form', undefined, 'Legal Status')}</p>
                                    <p className="font-bold text-zinc-900">{t('legal.notice.editor.form')}</p>
                                </div>
                                <div className="space-y-2">
                                    <p className="text-sm text-zinc-600">{t('legal.notice.editor.labels.capital', undefined, 'Registration')}</p>
                                    <p className="font-bold text-zinc-900">{t('legal.notice.editor.capital')}</p>
                                </div>
                                <div className="space-y-2">
                                    <p className="text-sm text-zinc-600">{t('legal.notice.editor.labels.hq', undefined, 'Contact')}</p>
                                    <p className="font-bold text-zinc-900">{t('legal.notice.editor.hq')}</p>
                                </div>
                                {entityRows.map((row) => (
                                    <div key={row.key} className="space-y-2">
                                        <p className="text-sm text-zinc-600">{t(`legal.notice.editor.labels.${row.key}`)}</p>
                                        <p className="font-bold text-zinc-900">{row.value}</p>
                                    </div>
                                ))}
                            </div>
                            <p className="mt-6 text-sm text-zinc-600 leading-relaxed border-l-2 border-gold-line pl-4">
                                {t('legal.notice.editor.note', undefined, 'Roomivo is run by its founders, student-entrepreneurs under the SNEE (Statut National Étudiant-Entrepreneur), incubated by Audencia Pôle Entrepreneuriat and PÉPITE Pays de la Loire (French Ministry of Higher Education).')}
                            </p>
                        </motion.section>

                        <motion.section variants={sectionVariants}>
                            <h2 className="mb-3 text-[1.35rem] text-zinc-950 sm:text-[1.6rem]">
                                {t('legal.notice.contactPoints.title')}
                            </h2>
                            <p className="text-base leading-[1.75] text-zinc-700">
                                {t('legal.notice.contactPoints.content')}
                            </p>
                        </motion.section>

                        <motion.section variants={sectionVariants}>
                            <h2 className="mb-3 text-[1.35rem] text-zinc-950 sm:text-[1.6rem]">
                                {t('legal.notice.infrastructure.title', undefined, 'Infrastructure')}
                            </h2>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-zinc-600">
                                <div className="space-y-2">
                                    <p className="text-sm text-zinc-600">{t('legal.notice.infrastructure.frontend.title', undefined, 'Hosting Provider')}</p>
                                    <p className="font-bold text-zinc-900">{t('legal.notice.infrastructure.frontend.company', undefined, 'Render Services, Inc.')}</p>
                                    <p className="text-sm">{t('legal.notice.infrastructure.frontend.address', undefined, '525 Brannan Street, Suite 300, San Francisco, CA 94107, USA')}</p>
                                </div>
                                <div className="space-y-2">
                                    <p className="text-sm text-zinc-600">{t('legal.notice.infrastructure.backend.title', undefined, 'Data Region')}</p>
                                    <p className="font-bold text-zinc-900">{t('legal.notice.infrastructure.backend.company', undefined, 'European Union — Frankfurt, Germany')}</p>
                                    <p className="text-sm">{t('legal.notice.infrastructure.backend.address', undefined, 'Personal data is hosted within the EU (GDPR-compliant region).')}</p>
                                </div>
                            </div>
                        </motion.section>
                    </div>

                    {/* Contact Disclaimer */}
                    <motion.div 
                        variants={sectionVariants}
                        className="border-t border-zinc-200 pt-6"
                    >
                        <p className="text-sm text-zinc-600">
                            Roomivo Technologies Private Limited — Audencia Pôle Entrepreneuriat / PÉPITE Pays de la Loire
                        </p>
                    </motion.div>
                </motion.div>
            </div>
        </>
    );
}

"use client";

import { motion } from 'framer-motion';
import { useLanguage } from '@/lib/LanguageContext';

export default function GDPRPage() {
    const { t } = useLanguage();

    const containerVariants = {
        hidden: { opacity: 0 },
        visible: {
            opacity: 1,
            transition: { staggerChildren: 0.15 }
        }
    };

    const sectionVariants = {
        hidden: { y: 20, opacity: 0 },
        visible: {
            y: 0,
            opacity: 1,
            transition: { type: "spring" as any, damping: 25, stiffness: 100 }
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
                            {t('legal.gdpr.badge', undefined, 'Data Sovereignty')}
                        </div>
                        <h1 className="text-zinc-950">
                            {t('legal.gdpr.title', undefined, 'GDPR & Rights')}
                        </h1>
                        <p className="text-base text-zinc-600 sm:text-lg">
                            {t('legal.gdpr.subtitle', undefined, 'Your account data is hosted in the EU. Document analysis is performed securely by an approved data processor — we keep only the verification result, never your documents.')}
                        </p>
                    </motion.div>

                    {/* Content Sections */}
                    <div className="space-y-10">
                        <motion.section variants={sectionVariants}>
                            <h2 className="mb-3 text-[1.35rem] text-zinc-950 sm:text-[1.6rem]">
                                {t('legal.gdpr.sections.fundamental.title', undefined, 'Fundamental Rights')}
                            </h2>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="space-y-4">
                                    <div className="flex items-center gap-3">
                                        <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full border border-gold-line bg-gold-wash font-display text-sm text-gold-text">A</span>
                                        <p className="text-sm font-semibold text-zinc-950">{t('legal.gdpr.rights.access.title', undefined, 'Access & Portability')}</p>
                                    </div>
                                    <p className="text-sm text-zinc-600 leading-relaxed">
                                        {t('legal.gdpr.rights.access.content', undefined, 'Extract a machine-readable archive of all personal data and verification proofs tied to your account.')}
                                    </p>
                                </div>
                                <div className="space-y-4">
                                    <div className="flex items-center gap-3">
                                        <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full border border-gold-line bg-gold-wash font-display text-sm text-gold-text">R</span>
                                        <p className="text-sm font-semibold text-zinc-950">{t('legal.gdpr.rights.rectification.title', undefined, 'Rectification')}</p>
                                    </div>
                                    <p className="text-sm text-zinc-600 leading-relaxed">
                                        {t('legal.gdpr.rights.rectification.content', undefined, 'Instantly update inaccurate information. Modifying documents may trigger a mandatory re-verification.')}
                                    </p>
                                </div>
                                <div className="space-y-4 md:col-span-2 pt-6 border-t border-zinc-200">
                                    <div className="flex items-center gap-3">
                                        <span className="flex h-10 w-10 flex-none items-center justify-center rounded-full border border-gold-line bg-gold-wash font-display text-sm text-gold-text">F</span>
                                        <p className="text-sm font-semibold text-zinc-950">{t('legal.gdpr.rights.forgotten.title', undefined, 'Right to be Forgotten')}</p>
                                    </div>
                                    <p className="text-sm text-zinc-600 leading-relaxed">
                                        {t('legal.gdpr.rights.forgotten.content', undefined, 'Permanent deletion of your account and dossiers. Retention requirements may temporarily apply for active leases.')}
                                    </p>
                                </div>
                            </div>
                        </motion.section>

                        <motion.section variants={sectionVariants}>
                            <h2 className="mb-3 text-[1.35rem] text-zinc-950 sm:text-[1.6rem]">
                                {t('legal.gdpr.sections.contact.title', undefined, 'Exercise Your Rights')}
                            </h2>
                            <p className="mb-5 text-base leading-[1.75] text-zinc-700">
                                {t('legal.gdpr.sections.contact.content', undefined, 'Most rights can be exercised directly via your dashboard. For manual requests, contact us at the address below.')}
                            </p>
                            <div className="inline-block break-all rounded-2xl border border-zinc-200 bg-white px-5 py-3 font-mono text-sm text-zinc-950">
                                contact@roomivo.eu
                            </div>
                        </motion.section>
                    </div>

                    {/* Footer Info */}
                    <motion.div 
                        variants={sectionVariants}
                        className="border-t border-zinc-200 pt-6"
                    >
                        <p className="text-sm text-zinc-600">
                            {t('legal.terms.lastUpdated', undefined, 'Last Updated')} • February 2026
                        </p>
                    </motion.div>
                </motion.div>
            </div>
        </>
    );
}

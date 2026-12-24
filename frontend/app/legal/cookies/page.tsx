"use client";

import { motion } from 'framer-motion';
import { useLanguage } from '@/lib/LanguageContext';

export default function CookiesPage() {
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
                            {t('cookies.badge', undefined, 'Privacy Intelligence')}
                        </div>
                        <h1 className="text-zinc-950">
                            {t('cookies.title', undefined, 'Cookie Policy')}
                        </h1>
                        <p className="text-base text-zinc-600 sm:text-lg">
                            {t('cookies.description', undefined, 'Roomivo uses minimal tracking to ensure a seamless, secure, and fast experience.')}
                        </p>
                    </motion.div>

                    {/* Content Sections */}
                    <div className="space-y-10">
                        <motion.section variants={sectionVariants}>
                            <h2 className="mb-3 text-[1.35rem] text-zinc-950 sm:text-[1.6rem]">
                                {t('cookies.sections.categories.title', undefined, 'Essential vs. Optional')}
                            </h2>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 text-zinc-600">
                                <div className="space-y-4">
                                    <p className="text-sm font-semibold text-zinc-950">{t('cookies.categories.necessary.title', undefined, 'Strictly Necessary')}</p>
                                    <p className="text-sm leading-relaxed">
                                        {t('cookies.categories.necessary.content', undefined, 'Vital for authentication tokens, CSRF protection, and load balancing. These cannot be disabled.')}
                                    </p>
                                </div>
                                <div className="space-y-4">
                                    <p className="text-sm font-semibold text-zinc-950">{t('cookies.categories.analytics.title', undefined, 'Performance')}</p>
                                    <p className="text-sm leading-relaxed">
                                        {t('cookies.categories.analytics.content', undefined, 'Anonymized, privacy-first analytics to identify bottlenecks and improve application performance.')}
                                    </p>
                                </div>
                            </div>
                        </motion.section>

                        <motion.section variants={sectionVariants}>
                            <h2 className="mb-3 text-[1.35rem] text-zinc-950 sm:text-[1.6rem]">
                                {t('cookies.sections.management.title', undefined, 'Managing Preferences')}
                            </h2>
                            <p className="text-base leading-[1.75] text-zinc-700">
                                {t('cookies.sections.management.content', undefined, "You remain in control. Most browsers allow universal cookie blocking, though blocking essential cookies will terminate your active Roomivo session.")}
                            </p>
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

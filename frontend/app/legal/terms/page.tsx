"use client";

import { motion, Variants } from 'framer-motion';
import { useLanguage } from '@/lib/LanguageContext';

export default function TermsPage() {
    const { t } = useLanguage();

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
                            {t('landing.hero.badge', undefined, 'Legal Framework')}
                        </div>
                        <h1 className="text-zinc-950">
                            {t('legal.terms.title')}
                        </h1>
                        <p className="text-base text-zinc-600 sm:text-lg">
                            {t('legal.terms.description')}
                        </p>
                    </motion.div>

                    {/* Content Sections */}
                    <div className="space-y-10">
                        {['service', 'obligations', 'fraud', 'listings', 'liability'].map((sectionKey) => (
                            <motion.section 
                                key={sectionKey}
                                variants={sectionVariants}
                                className={sectionKey === 'fraud' ? 'rounded-[1.5rem] border border-gold-line bg-gold-wash p-5' : ''}
                            >
                                <h2 className="mb-3 text-[1.35rem] text-zinc-950 sm:text-[1.6rem]">
                                    {t(`legal.terms.sections.${sectionKey}.title`)}
                                </h2>
                                <p className="text-base leading-[1.75] text-zinc-700">
                                    {t(`legal.terms.sections.${sectionKey}.content`)}
                                </p>
                            </motion.section>
                        ))}
                    </div>

                    {/* Footer Info */}
                    <motion.div 
                        variants={sectionVariants}
                        className="border-t border-zinc-200 pt-6"
                    >
                        <p className="text-sm text-zinc-600">
                            {t('legal.terms.lastUpdated')}
                        </p>
                    </motion.div>
                </motion.div>
            </div>
        </>
    );
}

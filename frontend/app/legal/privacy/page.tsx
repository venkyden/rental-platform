"use client";

import { motion, Variants } from 'framer-motion';
import { useLanguage } from '@/lib/LanguageContext';

const SECTIONS = ['controller', 'data', 'purposes', 'recipients', 'transfers', 'retention', 'automated', 'rights', 'security'];

export default function PrivacyPage() {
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
                            {t('legal.privacy.subtitle', undefined, 'Privacy & Trust')}
                        </div>
                        <h1 className="text-zinc-950">
                            {t('legal.privacy.title')}
                        </h1>
                        <p className="text-base text-zinc-600 sm:text-lg">
                            {t('legal.privacy.description')}
                        </p>
                    </motion.div>

                    {/* Content Sections */}
                    <div className="space-y-10">
                        {SECTIONS.map((sectionKey) => (
                            <motion.section 
                                key={sectionKey}
                                variants={sectionVariants}
                               
                            >
                                <h2 className="mb-3 text-[1.35rem] text-zinc-950 sm:text-[1.6rem]">
                                    {t(`legal.privacy.sections.${sectionKey}.title`)}
                                </h2>
                                <div className="space-y-4">
                                    {t(`legal.privacy.sections.${sectionKey}.content`).split('\n\n').map((paragraph, i) => (
                                        <p key={i} className="text-base leading-[1.75] text-zinc-700">{paragraph}</p>
                                    ))}
                                </div>
                            </motion.section>
                        ))}
                    </div>

                    <p className="text-sm text-zinc-600">
                        {t('legal.privacy.lastUpdated')}
                    </p>
                </motion.div>
            </div>
        </>
    );
}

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
                            {t('cookies.badge')}
                        </div>
                        <h1 className="text-zinc-950">
                            {t('cookies.title')}
                        </h1>
                        <p className="text-base text-zinc-600 sm:text-lg">
                            {t('cookies.description').replace('{{more}}', '').trim()}
                        </p>
                    </motion.div>

                    {/* Content Sections */}
                    <div className="space-y-10">
                        {(['used', 'management'] as const).map((part) => (
                            <motion.section key={part} variants={sectionVariants}>
                                <h2 className="mb-3 text-[1.35rem] text-zinc-950 sm:text-[1.6rem]">{t(`cookies.sections.${part}.title`)}</h2>
                                <p className="text-base leading-[1.75] text-zinc-700">{t(`cookies.sections.${part}.content`)}</p>
                            </motion.section>
                        ))}
                    </div>

                    {/* Footer Info */}
                    <motion.div 
                        variants={sectionVariants}
                        className="border-t border-zinc-200 pt-6"
                    >
                        <p className="text-sm text-zinc-600">
                            {t('legal.privacy.lastUpdated')}
                        </p>
                    </motion.div>
                </motion.div>
            </div>
        </>
    );
}

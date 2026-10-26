'use client';

import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Shield, ChevronLeft } from 'lucide-react';
import ProtectedRoute from '@/components/ProtectedRoute';
import Navbar from '@/components/Navbar';
import PremiumLayout from '@/components/PremiumLayout';
import { useLanguage } from '@/lib/LanguageContext';

export default function DocumentsPage() {
    const router = useRouter();
    const { t } = useLanguage();

    return (
        <ProtectedRoute>
            <PremiumLayout withNavbar={true}>
                <div className="absolute inset-0 bg-[url('/grid.svg')] bg-center [mask-image:linear-gradient(180deg,white,rgba(255,255,255,0))] opacity-10 pointer-events-none"></div>

                <div className="max-w-7xl mx-auto px-6 lg:px-12 py-20 relative z-10">
                    <div className="flex items-center gap-8 mb-20">
                        <button
                            onClick={() => router.push('/dashboard')}
                            className="w-16 h-16 rounded-2xl bg-white shadow-2xl border border-white/40 flex items-center justify-center hover:scale-110 active:scale-95 transition-all group overflow-hidden relative"
                        >
                            <div className="absolute inset-0 bg-gradient-to-br from-zinc-100 to-transparent opacity-50"></div>
                            <span className="text-2xl font-black relative z-10 group-hover:-translate-x-1 transition-transform">←</span>
                        </button>
                        <div className="space-y-2">
                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900/5 border border-zinc-900/10 text-zinc-900 text-xs font-black uppercase tracking-[0.2em]">
                                {t('documents.badge', undefined, 'Checked, then deleted')}
                            </div>
                            <h1 className="text-5xl sm:text-7xl font-black tracking-tighter text-zinc-900 uppercase leading-none">
                                {t('documents.title', undefined, 'Secure Vault')}
                            </h1>
                            <p className="text-xs font-black text-zinc-400 uppercase tracking-[0.4em]">
                                {t('documents.subtitle', undefined, 'What happens to the documents you submit')}
                            </p>
                        </div>
                    </div>

                    <div className="max-w-2xl">
                        {/* Main Status Card */}
                        <motion.div 
                            initial={{ opacity: 0, x: -20 }}
                            animate={{ opacity: 1, x: 0 }}
                            className="glass-card !p-12 sm:!p-16 rounded-[3rem] border-zinc-100 relative overflow-hidden shadow-2xl"
                        >
                             <div className="absolute top-0 right-0 w-64 h-64 bg-zinc-900/5 rounded-full blur-[80px] -translate-y-1/2 translate-x-1/2 pointer-events-none"></div>
                            
                            <div className="flex items-center gap-6 mb-12">
                                <div className="w-20 h-20 bg-zinc-900/5 rounded-[2rem] flex items-center justify-center shadow-inner">
                                    <Shield className="w-10 h-10 text-zinc-900" />
                                </div>
                                <h2 className="text-3xl font-black tracking-tighter uppercase">{t('documents.verification', undefined, 'Verification status')}</h2>
                            </div>

                            <p className="text-xl text-zinc-500 font-medium leading-relaxed mb-12">
                                {t('documents.description', undefined, 'Identity documents, tax notices and payslips you submit for a check are deleted once the check ends. What Roomivo keeps is the signed result of each check.')}
                            </p>

                            <button
                                onClick={() => router.push('/verification')}
                                className="w-full py-6 bg-zinc-900 text-white rounded-[2rem] text-sm font-black uppercase tracking-[0.4em] hover:scale-[1.02] active:scale-95 transition-all shadow-2xl"
                            >
                                {t('documents.resultsButton', undefined, 'See my check results')} →
                            </button>
                        </motion.div>
                    </div>
                </div>
            </PremiumLayout>
        </ProtectedRoute>
    );
}

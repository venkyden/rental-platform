"use client";

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { disputeApi, Dispute } from '@/app/lib/api/dispute';
import { 
    AlertTriangle, 
    Clock, 
    CheckCircle2, 
    ChevronRight, 
    FileText, 
    MessageSquare,
    Image as ImageIcon
} from 'lucide-react';
import { toast } from 'react-hot-toast';

import { useLanguage } from '@/lib/LanguageContext';
import ProtectedRoute from '@/components/ProtectedRoute';
import PremiumEmptyState from '@/components/PremiumEmptyState';
import PremiumLayout from '@/components/PremiumLayout';
import { ButtonLink } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { euros } from '@/lib/format';

function MyDisputesContent() {
    const { t, language } = useLanguage();
    const router = useRouter();
    const searchParams = useSearchParams();
    const success = searchParams.get('success');

    const [disputes, setDisputes] = useState<Dispute[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState<string>('all');

    useEffect(() => {
        if (success) {
            toast.success(t('disputes.incident.messages.success', undefined, undefined));
        }
        loadDisputes();
    }, [success]);

    const loadDisputes = async () => {
        try {
            const data = await disputeApi.listMyDisputes();
            setDisputes(data);
        } catch (err) {
            console.error(err);
            toast.error(t('disputes.messages.loadError', undefined, undefined));
        } finally {
            setLoading(false);
        }
    };

    const filteredDisputes = disputes.filter(d => {
        if (filter === 'all') return true;
        return d.status === filter;
    });

    const getStatusStyles = (status: string) => {
        switch (status) {
            case 'open':
                return 'bg-zinc-900 text-white border-zinc-900';
            case 'awaiting_response':
                return 'bg-zinc-100 text-zinc-900 border-zinc-200';
            case 'under_review':
                return 'bg-zinc-100 text-zinc-500 border-zinc-200';
            case 'closed':
                return 'bg-zinc-50 text-zinc-400 border-zinc-100';
            default:
                return 'bg-zinc-100 text-zinc-700 border-zinc-200';
        }
    };

    const getStatusLabel = (status: string) => {
        return t(`disputes.status.${status}` as any, undefined, undefined);
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-zinc-50">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-zinc-900"></div>
            </div>
        );
    }

    return (
        <PremiumLayout withNavbar={true}>
            <div className="mx-auto w-full max-w-5xl px-4 py-8">
                <PageHeader title={t('disputes.title')} subtitle={t('disputes.subtitle')} className="mb-6" actions={<ButtonLink href="/disputes/new">+ {t('disputes.report')}</ButtonLink>} />
                <div className="mb-8 flex flex-wrap gap-2">
                    {['all', 'open', 'awaiting_response', 'under_review', 'closed'].map((f) => (
                        <button
                            key={f}
                            onClick={() => setFilter(f)}
                            aria-pressed={filter === f}
                            className={`min-h-11 rounded-full border px-4 py-2 text-sm font-semibold ${filter === f ? 'border-ink bg-ink text-white' : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400'}`}
                        >
                            {f === 'all' ? t('dashboard.inbox.filters.all') : t(`disputes.status.${f}`)}
                        </button>
                    ))}
                </div>

                {/* Disputes List */}
                {filteredDisputes.length === 0 ? (
                    <PremiumEmptyState icon={FileText} title={t('disputes.noReports')} description={t('disputes.noReportsDesc')} />
                ) : (
                    <div className="grid gap-4">
                        {filteredDisputes.map((dispute) => (
                            <button
                                key={dispute.id}
                                onClick={() => router.push(`/disputes/${dispute.id}`)}
                                className="group bg-white border border-zinc-200 rounded-3xl p-6 flex flex-col sm:flex-row items-start sm:items-center gap-6 hover:border-zinc-900 transition-all hover:shadow-xl hover:scale-[1.01] text-left"
                            >
                                {/* Left: Status & Icon */}
                                <div className={`w-16 h-16 shrink-0 rounded-2xl flex items-center justify-center border-2 ${getStatusStyles(dispute.status)}`}>
                                    {dispute.status === 'closed' ? <CheckCircle2 className="w-8 h-8" /> : <Clock className="w-8 h-8" />}
                                </div>

                                {/* Center: Info */}
                                <div className="flex-grow min-w-0">
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className={`text-xs font-extrabold uppercase tracking-widest px-2 py-0.5 rounded-md border ${getStatusStyles(dispute.status)}`}>
                                            {getStatusLabel(dispute.status)}
                                        </span>
                                        <span className="text-xs font-bold text-zinc-400 uppercase tracking-widest">
                                            {new Date(dispute.created_at).toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-US', { month: 'short', day: '2-digit', year: 'numeric' })}
                                        </span>
                                    </div>
                                    <h3 className="text-lg font-bold truncate group-hover:text-zinc-900 transition-colors">
                                        {dispute.title}
                                    </h3>
                                    <p className="text-sm text-zinc-500 line-clamp-1 mt-1">
                                        {dispute.description}
                                    </p>
                                    
                                    <div className="flex items-center gap-4 mt-4 text-xs font-bold uppercase tracking-tighter text-zinc-400">
                                        <div className="flex items-center gap-1">
                                            <ImageIcon className="w-3.5 h-3.5" />
                                            <span>{dispute.evidence_urls.length} {t('disputes.evidence', undefined, undefined)}</span>
                                        </div>
                                        {dispute.amount_claimed && (
                                            <div className="flex items-center gap-1">
                                                <AlertTriangle className="w-3.5 h-3.5" />
                                                <span>{euros(dispute.amount_claimed, language)}</span>
                                            </div>
                                        )}
                                        {dispute.response_description && (
                                            <div className="flex items-center gap-1 text-zinc-900">
                                                <MessageSquare className="w-3.5 h-3.5" />
                                                <span>{t('disputes.responseReceived', undefined, undefined)}</span>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                {/* Right: Arrow */}
                                <div className="p-2 rounded-full bg-zinc-50 group-hover:bg-zinc-900 group-hover:text-white transition-all">
                                    <ChevronRight className="w-5 h-5" />
                                </div>
                            </button>
                        ))}
                    </div>
                )}

                <Card tone="wash" className="mt-10">
                    <h2 className="text-xl text-zinc-950">{t('disputes.platformRoleTitle')}</h2>
                    <p className="mt-2 max-w-2xl">{t('disputes.platformRoleDesc')}</p>
                </Card>
            </div>
        </PremiumLayout>
    );
}

export default function MyDisputesPage() {
    return (
        <Suspense fallback={
            <div className="min-h-screen flex items-center justify-center bg-zinc-50">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-zinc-900"></div>
            </div>
        }>
            <ProtectedRoute><MyDisputesContent /></ProtectedRoute>
        </Suspense>
    );
}

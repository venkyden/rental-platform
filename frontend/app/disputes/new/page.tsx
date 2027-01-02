'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/useAuth';
import { useLanguage } from '@/lib/LanguageContext';
import { useToast } from '@/lib/ToastContext';
import { usePageTitle } from '@/lib/usePageTitle';
import { leaseApi, Lease } from '@/app/lib/api/lease';
import { disputeApi, DisputeCategory } from '@/app/lib/api/dispute';
import { apiClient } from '@/lib/api';
import ProtectedRoute from '@/components/ProtectedRoute';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import { ShieldAlert, ArrowLeft, UploadCloud, X, Loader2 } from 'lucide-react';

export default function NewDisputePage() {
    const { user } = useAuth();
    const router = useRouter();
    const { t, language } = useLanguage();
    const toast = useToast();
    usePageTitle(t('disputes.report'));

    const [leases, setLeases] = useState<Lease[]>([]);
    const [loadingLeases, setLoadingLeases] = useState(true);
    
    // Form state
    const [leaseId, setLeaseId] = useState('');
    const [category, setCategory] = useState<DisputeCategory | ''>('');
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    
    // Upload state
    const [files, setFiles] = useState<File[]>([]);
    const [uploading, setUploading] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        const fetchLeases = async () => {
            try {
                // If the user is a tenant, we should fetch their leases
                const data = await leaseApi.list();
                setLeases(data);
                const asked = new URLSearchParams(window.location.search).get('lease');
                const chosen = data.find((lease) => lease.id === asked) ?? (data.length === 1 ? data[0] : null);
                if (chosen) setLeaseId(chosen.id);
            } catch (error) {
                console.error("Failed to fetch leases", error);
                toast.error(t('disputes.incident.leasesFailed'));
            } finally {
                setLoadingLeases(false);
            }
        };
        fetchLeases();
    }, [toast, t]);

    // What the server accepts (backend/app/routers/media.py).
    const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/quicktime']);

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files) return;
        const incoming = Array.from(e.target.files!);
        const rejected: string[] = [];
        const accepted: File[] = [];
        for (const file of incoming) {
            if (!ALLOWED_MIME.has(file.type) || file.size > (file.type.startsWith('video/') ? 100 : 10) * 1024 * 1024) {
                rejected.push(file.name);
            } else {
                accepted.push(file);
            }
        }
        if (rejected.length > 0) toast.error(t('disputes.incident.filesSkipped', { files: rejected.join(', ') }));
        if (accepted.length > 0) setFiles(prev => [...prev, ...accepted]);
        e.target.value = '';
    };

    const removeFile = (index: number) => {
        setFiles(prev => prev.filter((_, i) => i !== index));
    };

    const lease = leases.find((one) => one.id === leaseId);
    const isLandlord = !!lease && lease.landlord_id === user?.id;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        
        if (!leaseId) {
            toast.error(t('disputes.incident.selectLease', undefined, 'Please select a lease'));
            return;
        }
        if (!category) {
            toast.error(t('disputes.incident.selectCategory', undefined, 'Please select a category'));
            return;
        }

        setSubmitting(true);
        try {
            // Upload files first if any
            let evidenceUrls: string[] = [];
            if (files.length > 0) {
                setUploading(true);
                const failedNames: string[] = [];
                for (const file of files) {
                    try {
                        const response = await apiClient.uploadMedia(file, "disputes");
                        if (response.url) evidenceUrls.push(response.url);
                    } catch {
                        failedNames.push(file.name);
                    }
                }
                setUploading(false);
                if (failedNames.length > 0) {
                    toast.error(t('disputes.incident.filesFailed', { files: failedNames.join(', ') }));
                    setSubmitting(false);
                    return;
                }
            }

            // Create dispute
            await disputeApi.create({
                lease_id: leaseId,
                accused_id: isLandlord ? lease?.tenant_id : lease?.landlord_id, // the person who is told
                category: category as DisputeCategory,
                title,
                description,
                evidence_urls: evidenceUrls
            });

            toast.success(t('disputes.incident.success', undefined, 'Incident reported successfully'));
            router.push('/disputes');
        } catch (error: any) {
            console.error("Error creating dispute:", error);
            toast.error(error.response?.data?.detail || t('disputes.incident.error', undefined, 'Failed to report incident'));
        } finally {
            setSubmitting(false);
            setUploading(false);
        }
    };

    return (
        <ProtectedRoute>
            <div className="min-h-screen bg-zinc-50 py-8 px-4 sm:px-6 lg:px-8 text-zinc-900">
                <div className="max-w-3xl mx-auto">
                    <div className="flex justify-between items-center mb-6">
                        <button
                            onClick={() => router.back()}
                            className="flex items-center text-sm font-medium text-zinc-500 hover:text-zinc-900 transition-colors"
                        >
                            <ArrowLeft className="w-4 h-4 mr-2" />
                            {t('disputes.back', undefined, 'Back to incidents')}
                        </button>
                        <LanguageSwitcher />
                    </div>

                    <div className="bg-white rounded-3xl shadow-sm border border-zinc-200 overflow-hidden">
                        <div className="px-6 py-8 border-b border-zinc-200 bg-zinc-50">
                            <div className="flex items-center gap-3">
                                <div className="p-3 bg-zinc-900 rounded-xl">
                                    <ShieldAlert className="w-6 h-6 text-white" />
                                </div>
                                <div>
                                    <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
                                        {t('disputes.report', undefined, 'Report an Incident')}
                                    </h1>
                                    <p className="text-sm text-zinc-500 mt-1">
                                        {t('disputes.incident.desc', undefined, 'Provide details about the issue to notify your landlord and our facilitation team.')}
                                    </p>
                                </div>
                            </div>
                        </div>

                        <form onSubmit={handleSubmit} className="p-6 space-y-6">
                            {!isLandlord && <div className="rounded-2xl border border-gold-line bg-gold-wash p-4 text-sm text-zinc-800">
                                <p className="font-bold text-zinc-950">{t('disputes.incident.dutyTitle')}</p>
                                <p className="mt-1">{t('disputes.incident.dutyDesc')}</p>
                            </div>}
                            {/* Lease Selection */}
                            <div>
                                <label className="block text-sm font-medium text-zinc-700 mb-1">
                                    {t('disputes.incident.lease', undefined, 'Select Lease')}
                                </label>
                                {loadingLeases ? (
                                    <div className="h-10 bg-zinc-100 rounded animate-pulse w-full"></div>
                                ) : leases.length === 0 ? (
                                    <div className="p-4 bg-zinc-50 text-zinc-900 rounded-xl text-sm border border-zinc-200">
                                        {t('disputes.incident.noLease', undefined, 'You do not have any active leases to report an incident on.')}
                                    </div>
                                ) : (
                                    <select
                                        value={leaseId}
                                        onChange={(e) => setLeaseId(e.target.value)}
                                        required
                                        className="w-full rounded-xl border border-zinc-300 bg-white px-4 py-2 text-sm focus:border-zinc-900 focus:ring-zinc-900 outline-none"
                                    >
                                        <option value="" disabled>-- {t('disputes.incident.selectLease', undefined, 'Select your lease')} --</option>
                                        {leases.map(lease => (
                                            <option key={lease.id} value={lease.id}>
                                                {t('disputes.incident.leaseFrom', { date: new Date(lease.start_date || lease.created_at || '').toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-GB') })}
                                            </option>
                                        ))}
                                    </select>
                                )}
                            </div>

                            {/* Category */}
                            <div>
                                <label className="block text-sm font-medium text-zinc-700 mb-1">
                                    {t('disputes.incident.category', undefined, 'Category')}
                                </label>
                                <select
                                    value={category}
                                    onChange={(e) => setCategory(e.target.value as DisputeCategory)}
                                    required
                                    className="w-full rounded-xl border border-zinc-300 bg-white px-4 py-2 text-sm focus:border-zinc-900 focus:ring-zinc-900 outline-none"
                                >
                                    <option value="" disabled>-- {t('disputes.incident.selectCategory', undefined, 'Select a category')} --</option>
                                    <option value="damage">{t('disputes.incident.categories.damage', undefined, 'Property Damage')}</option>
                                    <option value="appliance_failure">{t('disputes.incident.categories.appliance', undefined, 'Appliance Failure')}</option>
                                    <option value="cleaning">{t('disputes.incident.categories.cleaning', undefined, 'Cleaning / Hygiene')}</option>
                                    <option value="shared_liability">{t('disputes.incident.categories.shared', undefined, 'Shared Space Issue')}</option>
                                    <option value="other">{t('disputes.incident.categories.other', undefined, 'Other')}</option>
                                </select>
                            </div>

                            {/* Title */}
                            <div>
                                <label className="block text-sm font-medium text-zinc-700 mb-1">
                                    {t('disputes.incident.titleLabel', undefined, 'Issue Title')}
                                </label>
                                <input
                                    type="text"
                                    value={title}
                                    onChange={(e) => setTitle(e.target.value)}
                                    required
                                    placeholder={t('disputes.incident.titlePlaceholder', undefined, 'Brief description (e.g. Broken Heater)')}
                                    className="w-full rounded-xl border border-zinc-300 bg-white px-4 py-2 text-sm focus:border-zinc-900 focus:ring-zinc-900 outline-none"
                                />
                            </div>

                            {/* Description */}
                            <div>
                                <label className="block text-sm font-medium text-zinc-700 mb-1">
                                    {t('disputes.incident.description', undefined, 'Detailed Description')}
                                </label>
                                <textarea
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    required
                                    rows={5}
                                    placeholder={t('disputes.incident.descPlaceholder', undefined, 'Explain what happened in detail...')}
                                    className="w-full rounded-xl border border-zinc-300 bg-white px-4 py-2 text-sm focus:border-zinc-900 focus:ring-zinc-900 outline-none resize-none"
                                />
                            </div>

                            {/* Evidence Upload */}
                            <div>
                                <label className="block text-sm font-medium text-zinc-700 mb-1">
                                    {t('disputes.incident.evidence', undefined, 'Visual Evidence (Photos/Videos)')}
                                </label>
                                <div className="mt-2">
                                    <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-zinc-300 rounded-xl cursor-pointer hover:bg-zinc-50 transition-colors">
                                        <div className="flex flex-col items-center justify-center pt-5 pb-6">
                                            <UploadCloud className="w-8 h-8 text-zinc-400 mb-2" />
                                            <p className="text-sm text-zinc-500">
                                                <span className="font-semibold text-zinc-900">{t('properties.new.addPhotos', undefined, 'Add photos or a video')}</span>
                                            </p>
                                        </div>
                                        <input 
                                            type="file" 
                                            className="sr-only" 
                                            multiple 
                                            accept={[...ALLOWED_MIME].join(',')}
                                            onChange={handleFileChange}
                                        />
                                    </label>
                                </div>
                                
                                {files.length > 0 && (
                                    <ul className="mt-4 space-y-2">
                                        {files.map((file, index) => (
                                            <li key={index} className="flex items-center justify-between p-3 bg-zinc-50 rounded-lg border border-zinc-200">
                                                <span className="text-sm truncate text-zinc-700">
                                                    {file.name}
                                                </span>
                                                <button 
                                                    type="button" 
                                                    onClick={() => removeFile(index)}
                                                    className="p-1 text-zinc-400 hover:text-zinc-900 transition-colors"
                                                >
                                                    <X className="w-4 h-4" />
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>

                            {/* Submit */}
                            <div className="pt-4 border-t border-zinc-200">
                                <button
                                    type="submit"
                                    disabled={submitting || leases.length === 0}
                                    className="w-full flex justify-center items-center py-3 px-4 border border-transparent rounded-xl shadow-sm text-sm font-bold text-white bg-zinc-900 hover:bg-zinc-800 focus:outline-none focus:ring-4 focus:ring-zinc-900/20 disabled:opacity-50 transition-colors"
                                >
                                    {submitting ? (
                                        <>
                                            <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                                            {uploading ? t('disputes.incident.uploading', undefined, 'Uploading evidence...') : t('disputes.incident.submitting', undefined, 'Submitting...')}
                                        </>
                                    ) : (
                                        t('disputes.incident.submitBtn', undefined, 'Submit Incident Report')
                                    )}
                                </button>
                                <p className="mt-3 text-center text-sm text-zinc-600">{t('disputes.incident.sent')}</p>
                            </div>
                        </form>
                    </div>
                </div>
            </div>
        </ProtectedRoute>
    );
}

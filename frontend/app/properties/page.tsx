'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { isAgencyAccount, listsHomes } from '@/lib/roles';
import { useAuth } from '@/lib/useAuth';
import { useRouter } from 'next/navigation';
import ProtectedRoute from '@/components/ProtectedRoute';
import PremiumLayout from '@/components/PremiumLayout';
import { ButtonLink } from '@/components/ui/Button';
import { PageHeader } from '@/components/ui/PageHeader';
import EmptyState from '@/components/EmptyState';
import { apiClient } from '@/lib/api';
import { motion, Variants, AnimatePresence } from 'framer-motion';
import { resolveMediaUrl } from '@/lib/mediaUrl';
import VerificationUpload from '@/components/VerificationUpload';
import { useLanguage } from '@/lib/LanguageContext';
import { useToast } from '@/lib/ToastContext';
import PremiumEmptyState from '@/components/PremiumEmptyState';
import { PropertyCardSkeleton } from '@/components/SkeletonLoaders';
import { Building } from 'lucide-react';
import Image from 'next/image';
import { euros } from '@/lib/format';

const containerVariants: Variants = {
    hidden: { opacity: 0 },
    show: {
        opacity: 1,
        transition: {
            staggerChildren: 0.1
        }
    }
};

const itemVariants: Variants = {
    hidden: { opacity: 0, scale: 0.95, y: 20 },
    show: { opacity: 1, scale: 1, y: 0, transition: { type: 'spring', stiffness: 300, damping: 24 } }
};

interface Property {
    id: string;
    title: string;
    city: string;
    monthly_rent: number;
    bedrooms: number;
    status: string;
    photos: any[];
    created_at: string;
    ownership_verified?: boolean;
    by_agency?: boolean;
}

export default function PropertiesPage() {
    const { user, isAuthenticated } = useAuth();
    const router = useRouter();
    const { t, language } = useLanguage();
    const toast = useToast();
    const [properties, setProperties] = useState<Property[]>([]);
    const [loading, setLoading] = useState(true);
    const [filter, setFilter] = useState<'all' | 'draft' | 'active' | 'archived'>('all');
    const ITEMS_PER_PAGE = 12;
    const [hasMore, setHasMore] = useState(false);
    
    // Verification State
    const [verifyingProperty, setVerifyingProperty] = useState<string | null>(null);

    useEffect(() => {
        if (user && !listsHomes(user.role)) {
            router.replace('/dashboard');
            return;
        }
        loadProperties(false);
    }, [filter, user, router]);

    const loadProperties = async (isLoadMore = false) => {
        if (!user || !listsHomes(user.role)) return;

        try {
            if (!isLoadMore) {
                setLoading(true);
            }
            const response = await apiClient.client.get('/properties', {
                params: {
                    landlord_id: user.id,
                    status: filter, // 'all' must be sent: without a status the API returns published listings only
                    skip: isLoadMore ? properties.length : 0,
                    limit: ITEMS_PER_PAGE
                }
            });
            const data = response.data;
            if (isLoadMore) {
                setProperties(prev => [...prev, ...data]);
            } else {
                setProperties(data);
            }
            setHasMore(data.length === ITEMS_PER_PAGE);
        } catch (error) {
            console.error('Error loading properties:', error);
            toast.error(t('properties.errorLoading', undefined, 'Error loading properties'));
        } finally {
            setLoading(false);
        }
    };

    const handleLoadMore = () => {
        loadProperties(true);
    };

    const handleDelete = async (id: string) => {
        if (!confirm(t('property.landlord.deleteConfirm', undefined, 'Are you sure you want to delete this property?'))) return;

        try {
            await apiClient.deleteProperty(id);
            loadProperties(false);
            toast.success(t('property.error.deleteSuccess', undefined, 'Property deleted successfully'));
        } catch (error) {
            toast.error(t('properties.changeFailed'));
        }
    };

    const handleArchive = async (id: string) => {
        if (!confirm(t('property.landlord.archiveConfirm', undefined, 'Are you sure you want to archive this property?'))) return;

        try {
            await apiClient.archiveProperty(id);
            loadProperties(false);
            toast.success(t('property.success.archive', undefined, 'Property archived successfully'));
        } catch (error) {
            toast.error(t('properties.changeFailed'));
        }
    };

    const handleUnarchive = async (id: string) => {
        try {
            await apiClient.unarchiveProperty(id);
            loadProperties(false);
            toast.success(t('property.success.unarchive', undefined, 'Property unarchived successfully'));
        } catch (error) {
            toast.error(t('properties.changeFailed'));
        }
    };

    return (
        <ProtectedRoute>
            <PremiumLayout withNavbar={true}>
                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 py-8 relative z-10">
                    <PageHeader title={t('properties.yourProperties')} subtitle={t('properties.description')} className="mb-8" actions={<>
                        <ButtonLink href="/properties/new">+ {t('properties.addProperty')}</ButtonLink>
                        {isAgencyAccount(user) && <Link href="/properties/import" className="font-semibold underline underline-offset-4">{t('agency.import.link')}</Link>}
                    </>} />

                    <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap gap-2">
                            {['all', 'draft', 'active', 'archived'].map((status) => (
                                <button
                                    key={status}
                                    onClick={() => setFilter(status as any)}
                                    aria-pressed={filter === status}
                                    className={`min-h-11 rounded-full border px-4 py-2 text-sm font-semibold ${
                                        filter === status 
                                        ? 'border-ink bg-ink text-white' 
                                        : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400'
                                    }`}
                                >
                                    {t(`properties.filters.${status}`, undefined, status)}
                                </button>
                            ))}
                        </div>
                        <div className="hidden sm:block">
                            <span className="text-sm text-zinc-600">{t(properties.length === 1 ? 'properties.listingsOne' : 'properties.listingsCount', { count: properties.length })}</span>
                        </div>
                    </div>

                    {/* Content */}
                    {loading ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {[1, 2, 3, 4, 5, 6].map(i => <PropertyCardSkeleton key={i} />)}
                        </div>
                    ) : properties.length === 0 ? (
                        <PremiumEmptyState
                            icon={Building}
                            title={t('properties.emptyTitle', undefined, 'Portfolio Empty')}
                            description={t('properties.emptyDescription', undefined, 'Start by adding your first listing to the platform to begin your journey.')}
                            actionLabel={t('properties.addProperty', undefined, 'Create Listing')}
                            onAction={() => router.push('/properties/new')}
                        />
                    ) : (
                        <motion.div
                            variants={containerVariants}
                            initial="hidden" animate="show"
                            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
                        >
                            {properties.map((property) => {
                                const thumbnail = property.photos?.find((p: any) => p.media_type !== 'video') || property.photos?.[0];
                                const isThumbnailVideo = thumbnail?.media_type === 'video';
                                return (
                                <motion.div
                                    variants={itemVariants}
                                    key={property.id}
                                    className="group glass-card !p-0 overflow-hidden flex flex-col rounded-[1.75rem] relative"
                                >
                                    <div className="aspect-[16/11] bg-zinc-100 relative overflow-hidden">
                                        {thumbnail && isThumbnailVideo ? (
                                            <video
                                                src={resolveMediaUrl(thumbnail.url)}
                                                className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-1000"
                                                muted
                                                playsInline
                                                preload="metadata"
                                            />
                                        ) : thumbnail ? (
                                            <Image
                                                src={resolveMediaUrl(thumbnail.url)}
                                                alt={property.title}
                                                fill
                                                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                                                className="object-cover group-hover:scale-110 transition-transform duration-1000"
                                            />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center text-sm text-zinc-600">{t('property.media.noMedia', undefined, 'No Imagery')}</div>
                                        )}
                                        <div className="absolute top-6 right-6">
                                            <div className={`px-3 py-1 rounded-full text-xs font-semibold ${property.status === 'active' ? 'bg-gold-ink text-white' : 'bg-white border border-zinc-200 text-zinc-700'}`}>
                                                {t(property.status === 'draft' ? 'property.status.draft' : `properties.filters.${property.status}`, undefined, property.status)}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="p-6 flex flex-col flex-1">
                                        <div className="mb-1.5">
                                            <h3 className="text-xl text-zinc-950 break-words">{property.title}</h3>
                                        </div>
                                        
                                        <p className="mb-5 text-sm text-zinc-600">
                                            {[property.city, property.bedrooms > 0 && `${property.bedrooms} ${t(property.bedrooms > 1 ? 'listing.bedrooms' : 'listing.bedroom')}`,
                                                `${euros(property.monthly_rent, language)} ${t('listing.perMonth')}`].filter(Boolean).join(' · ')}
                                        </p>

                                        {/* Whether the papers of the home were checked */}
                                        <div className="mb-5">
                                            {property.ownership_verified ? (
                                                <div className="flex items-center gap-2.5 text-sm font-semibold text-gold-text bg-gold-wash px-4 py-2.5 rounded-full border border-gold-line">
                                                    <div className="w-2 h-2 rounded-full bg-gold" />
                                                    {t('property.status.verified', undefined, 'Property papers checked')}
                                                </div>
                                            ) : !property.by_agency && (
                                                <button 
                                                    onClick={() => setVerifyingProperty(property.id)}
                                                    className="w-full flex items-center justify-center gap-2.5 min-h-11 text-sm font-semibold text-zinc-800 bg-white px-4 py-2.5 rounded-full border border-dashed border-zinc-400 hover:border-zinc-600"
                                                >
                                                    <div className="w-2 h-2 rounded-full bg-zinc-400" />
                                                    {t('verification.buttons.ownership', undefined, 'Validate Ownership')}
                                                </button>
                                            )}
                                        </div>

                                        <div className="mt-auto flex flex-col gap-2">
                                            {['draft', 'inactive', 'archived'].includes(property.status) && (
                                                <button
                                                    onClick={() => router.push(property.status === 'draft' ? `/properties/new?draft=${property.id}` : `/properties/${property.id}`)}
                                                    className="btn-primary w-full mb-1"
                                                >
                                                    {t(property.status === 'draft' ? 'properties.new.finish' : 'property.actions.previewAndPublish')}
                                                </button>
                                            )}
                                            <div className="grid grid-cols-2 gap-2">
                                                <button
                                                    onClick={() => router.push(`/properties/${property.id}/edit`)}
                                                    className="min-h-11 rounded-full border border-zinc-300 bg-white px-3 py-2 text-sm font-semibold text-zinc-900 hover:border-zinc-500"
                                                >
                                                    {t('property.actions.edit', undefined, 'Edit')}
                                                </button>
                                                <button
                                                    onClick={() => router.push(`/properties/${property.id}`)}
                                                    className="min-h-11 rounded-full bg-ink px-3 py-2 text-sm font-semibold text-white"
                                                >
                                                    {t('property.actions.preview', undefined, 'Preview')}
                                                </button>
                                            </div>
                                            <div className="grid grid-cols-2 gap-2">
                                                {property.status === 'rented' ? (
                                                    <button
                                                        onClick={() => handleUnarchive(property.id)}
                                                        className="min-h-11 rounded-full border border-zinc-300 bg-white px-3 py-2 text-sm font-semibold text-zinc-900 hover:border-zinc-500"
                                                    >
                                                        {t('property.actions.unarchive', undefined, 'Unarchive')}
                                                    </button>
                                                ) : property.status === 'active' && (
                                                    <button
                                                        onClick={() => handleArchive(property.id)}
                                                        className="min-h-11 rounded-full border border-zinc-300 bg-white px-3 py-2 text-sm font-semibold text-zinc-900 hover:border-zinc-500"
                                                    >
                                                        {t('property.actions.archive', undefined, 'Archive')}
                                                    </button>
                                                )}
                                                <button
                                                    onClick={() => handleDelete(property.id)}
                                                    className="min-h-11 rounded-full border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-700 hover:border-red-400"
                                                >
                                                    {t('property.actions.delete', undefined, 'Delete')}
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </motion.div>
                            );
                            })}
                        </motion.div>
                    )}

                    {hasMore && (
                        <div className="mt-20 flex justify-center pb-20">
                            <button 
                                onClick={handleLoadMore}
                                className="btn-secondary"
                            >
                                {t('search.loadMore', undefined, 'Discover More Listings')}
                            </button>
                        </div>
                    )}
                </div>

                {/* Papers of the home */}
                <AnimatePresence>
                    {verifyingProperty && (
                        <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
                            <motion.div 
                                initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                                onClick={() => setVerifyingProperty(null)}
                                className="absolute inset-0 bg-zinc-950/80 backdrop-blur-2xl"
                            />
                            <motion.div 
                                initial={{ opacity: 0, scale: 0.95, y: 40 }}
                                animate={{ opacity: 1, scale: 1, y: 0 }}
                                exit={{ opacity: 0, scale: 0.95, y: 40 }}
                                className="relative bg-white rounded-[3rem] shadow-[0_60px_120px_-20px_rgba(0,0,0,0.5)] max-w-2xl w-full max-h-[90dvh] overflow-y-auto border border-white/20"
                            >
                                <div className="p-6 sm:p-16">
                                    <div className="mt-8">
                                        <VerificationUpload 
                                            verificationType="property"
                                            propertyId={verifyingProperty}
                                            onSuccessAction={() => {
                                                setVerifyingProperty(null);
                                                loadProperties();
                                            }}
                                            user={user}
                                        />
                                    </div>
                                </div>
                            </motion.div>
                        </div>
                    )}
                </AnimatePresence>
            </PremiumLayout>
        </ProtectedRoute>
    );
}

'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useAuth } from '@/lib/useAuth';
import ProtectedRoute from '@/components/ProtectedRoute';
import PremiumLayout from '@/components/PremiumLayout';
import { apiClient } from '@/lib/api';
import { resolveMediaUrl } from '@/lib/mediaUrl';
import GoodToKnowPanel from '@/components/walkthrough/GoodToKnowPanel';
import QuestionBox from '@/components/walkthrough/QuestionBox';
import FurnishedNotice from '@/components/walkthrough/FurnishedNotice';
import { bedroomCount, type Flatmates } from '@/lib/walkthrough';
import { decodeHtmlEntities } from '@/lib/textUtils';
import { useToast } from '@/lib/ToastContext';
import VisitScheduler from '@/components/VisitScheduler';
import VisitBookingWizard from '@/components/VisitBookingWizard';
import LeaseManager from '@/components/LeaseManager';
import { useLanguage } from '@/lib/LanguageContext';
import { motion, AnimatePresence } from 'framer-motion';
import NeighborhoodMap from '@/components/NeighborhoodMap';
import Image from 'next/image';
import Link from 'next/link';
import { euros } from '@/lib/format';
import {
    MapPin, Share2, Shield, Zap, Wind, Check, LayoutGrid, Info,
    TrendingUp, Heart, Navigation, Building2, Flame, AlertTriangle, Calendar, BadgeCheck, Download, Video,
    Users, ShieldCheck,
} from 'lucide-react';

interface PropertyPhoto {
    url?: string;
    file_url?: string;
    media_url?: string;
    path?: string;
    src?: string;
    media_type?: string;
    room_label?: string;
    caption?: string;
    gps_verified?: boolean;
}

interface RoomDetail {
    // written by the property wizard (Step4Layout / properties/new/steps/types.ts)
    surface?: number;
    surface_sqm?: number;
    size_sqm?: number;
    capacity?: number;
    description?: string;
    bedding?: string;
    custom_amenities?: string[];
    status?: 'available' | 'occupied';
    available_from?: string;
    monthly_rent?: number;
    // legacy fields — no longer written by the wizard, still read defensively
    // for records created before it settled on the fields above
    label?: string;
    room_type?: string;
    furnished?: boolean;
}

interface Property {
    id: string;
    landlord_id: string;
    title: string;
    description: string;
    property_type: string;
    address_line1: string | null; // null: the street is not open to this visitor
    address_line2?: string;
    city: string;
    postal_code: string;
    country: string;
    latitude?: number;
    longitude?: number;
    bedrooms: number;
    bathrooms: number;
    size_sqm: number;
    floor_number?: number;
    furnished: boolean;
    monthly_rent: number;
    deposit?: number;
    charges?: number;
    charges_included?: boolean;
    charges_description?: string;
    available_from?: string;
    amenities?: string[];
    custom_amenities?: string[];
    public_transport?: string[];
    nearby_landmarks?: Array<{ name?: string; distance?: string; type?: string }>;
    // media-session responses have historically returned either a bare array or
    // a { urls: string[] } wrapper — both still occur in stored data.
    photos?: Array<string | PropertyPhoto> | { urls: string[] };
    room_details?: RoomDetail[];
    is_colocation?: boolean;
    walkthrough_answers?: unknown;
    flatmates?: Flatmates | null;
    furnished_missing?: string[];
    furnished_unanswered?: string[];
    landlord_first_name?: string | null;
    landlord_identity_verified?: boolean;
    landlord_bio?: string | null;
    landlord_member_since?: string | null;
    status: string;
    views_count: number;
    created_at: string;
    updated_at?: string;
    published_at?: string;
    utilities_included?: string[];
    dpe_rating?: string;
    dpe_value?: number;
    ges_rating?: string;
    ges_value?: number;
    guarantor_required?: boolean;
    accepted_guarantor_types?: string[];
    accepted_tenant_types?: string[];
    guarantor_income_multiple?: number;
    lease_duration_months?: number;
    caf_eligible?: boolean;
    loyer_reference?: number;
    loyer_reference_majore?: number;
    complement_de_loyer?: number;
    complement_de_loyer_justification?: string;
    natural_risks_compliant?: boolean;
    is_saved?: boolean;
}

interface PropertyDetailClientProps {
    initialProperty: Property;
}

export default function PropertyDetailClient({ initialProperty }: PropertyDetailClientProps) {
    const router = useRouter();
    const params = useParams();
    const { user } = useAuth();
    const toast = useToast();
    const { t, language } = useLanguage();
    
    const [property, setProperty] = useState<Property>(initialProperty);
    const [loading, setLoading] = useState(false);
    const [publishing, setPublishing] = useState(false);
    const propertyId = (params?.id as string) || initialProperty.id;
    const [isApplying, setIsApplying] = useState(false);
    const [coverLetter, setCoverLetter] = useState('');
    const [submittingApp, setSubmittingApp] = useState(false);
    const [activePhotoIdx, setActivePhotoIdx] = useState(0);

    // Contextual login state
    const [showAuthModal, setShowAuthModal] = useState(false);
    const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

    const executeWithAuth = useCallback((action: () => void) => {
        if (user) {
            action();
        } else {
            setPendingAction(() => action);
            setShowAuthModal(true);
        }
    }, [user]);

    // The question box starts, or continues, the conversation with the landlord.
    const askLandlord = () => {
        const box = document.getElementById('question-box-input');
        box?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        box?.focus({ preventScroll: true });
    };

    const loadProperty = async () => {
        try {
            const response = await apiClient.client.get(`/properties/${propertyId}`);
            setProperty(response.data);
        } catch (error: any) {
            console.error('Error loading property on client:', error);
            if (error.response?.status === 404) {
                toast.error(t('property.error.notFound', undefined, 'Property not found'));
                router.push('/properties');
            }
        }
    };

    // Re-load property when user logs in so we can fetch dynamic fields like is_saved
    useEffect(() => {
        if (user) {
            loadProperty();
        }
    }, [user]);

    const handleDelete = async () => {
        if (!confirm(t('property.actions.deleteConfirm', undefined, 'Are you sure you want to delete this property?'))) return;

        try {
            await apiClient.client.delete(`/properties/${propertyId}`);
            toast.success(t('property.error.deleteSuccess', undefined, 'Property deleted successfully'));
            router.push('/properties');
        } catch (error) {
            toast.error(t('property.error.deleteFail', undefined, 'Failed to delete property'));
        }
    };

    const handlePublish = async () => {
        setPublishing(true);
        try {
            await apiClient.client.post(`/properties/${propertyId}/publish`);
            toast.success(t('property.error.publishSuccess', undefined, 'Property published successfully'));
            loadProperty();
        } catch (error: any) {
            const detail = error.response?.data?.detail;
            if (detail === 'landlord_bio_required') {
                toast.error(t('bio.landlordRequired', undefined, 'Add a short bio to your profile before publishing — tenants need to know who they are dealing with.'));
                router.push('/profile');
            } else {
                toast.error(detail || t('property.error.publishFail', undefined, 'Failed to publish property'));
            }
        } finally {
            setPublishing(false);
        }
    };

    const handleApply = async () => {
        setSubmittingApp(true);
        try {
            await apiClient.client.post('/applications', {
                property_id: propertyId,
                cover_letter: coverLetter
            });
            toast.success(t('property.apply.success', undefined, 'Application submitted successfully'));
            setIsApplying(false);
            setCoverLetter('');
        } catch (error: any) {
            const detail = error.response?.data?.detail;
            if (detail === 'tenant_bio_required') {
                toast.error(t('bio.tenantRequired', undefined, 'Add a short bio to your profile before applying — landlords need to know who they are dealing with.'));
                router.push('/profile');
            } else {
                toast.error(detail || t('property.apply.error', undefined, 'Failed to submit application'));
            }
        } finally {
            setSubmittingApp(false);
        }
    };

    const handleShare = () => {
        const url = window.location.href;
        if (navigator.share) {
            navigator.share({
                title: property?.title,
                text: property?.description,
                url: url,
            }).catch(() => {});
        } else {
            navigator.clipboard.writeText(url);
            toast.success(t('property.share.copied', undefined, 'Link copied to clipboard'));
        }
    };

    const handleToggleWishlist = async () => {
        executeWithAuth(async () => {
            try {
                if (property.is_saved) {
                    await apiClient.unsaveProperty(property.id);
                    setProperty(prev => ({ ...prev, is_saved: false }));
                    toast.success(t('property.wishlist.removed', undefined, 'Removed from wishlist'));
                } else {
                    await apiClient.saveProperty(property.id);
                    setProperty(prev => ({ ...prev, is_saved: true }));
                    toast.success(t('property.wishlist.added', undefined, 'Saved to wishlist'));
                }
            } catch (error) {
                toast.error(t('property.wishlist.error', undefined, 'Failed to update wishlist'));
            }
        });
    };

    const isOwner = user?.id === property.landlord_id;
    const fullAddress = [
        property.address_line1,
        property.address_line2,
        property.postal_code,
        property.city,
        property.country
    ].filter(Boolean).join(', ');

    // Parse amenities and features
    const amenities = Array.isArray(property.amenities) ? property.amenities : [];
    const customAmenities = Array.isArray(property.custom_amenities) ? property.custom_amenities : [];
    const publicTransport = Array.isArray(property.public_transport) ? property.public_transport : [];
    const nearbyLandmarks = Array.isArray(property.nearby_landmarks) ? property.nearby_landmarks : [];
    const getMediaRawUrl = (p: string | PropertyPhoto | undefined): string => {
        if (!p) return '';
        if (typeof p === 'string') return p;
        return p.url || p.file_url || p.media_url || p.path || p.src || '';
    };

    const getMediaType = (p: string | PropertyPhoto): string | undefined => (typeof p === 'string' ? undefined : p.media_type);
    const getRoomLabel = (p: string | PropertyPhoto | undefined): string | undefined => (p && typeof p !== 'string' ? p.room_label : undefined);
    const getGpsVerified = (p: string | PropertyPhoto | undefined): boolean => (!!p && typeof p !== 'string' && !!p.gps_verified);

    const photos: Array<string | PropertyPhoto> = Array.isArray(property.photos)
        ? property.photos
        : property.photos?.urls
            ? property.photos.urls.map((url: string) => ({ url }))
            : [];
    const galleryPhotos = photos.filter((p) => getMediaType(p) !== 'video' && !/\.(mp4|mov|webm|avi|m4v)$/i.test(getMediaRawUrl(p)));
    const walkthroughVideo = photos.find((p) => getMediaType(p) === 'video' || /\.(mp4|mov|webm|avi|m4v)$/i.test(getMediaRawUrl(p)));

    const activePhoto = galleryPhotos[activePhotoIdx] || galleryPhotos[0];

    return (
        <PremiumLayout withNavbar={true}>
            <div className="absolute inset-0 bg-[url('/grid.svg')] bg-center [mask-image:linear-gradient(180deg,white,rgba(255,255,255,0))] opacity-10 pointer-events-none"></div>

            <div className="max-w-7xl mx-auto px-6 lg:px-12 py-12 relative z-10">
                <header className="mb-16 flex items-center justify-between">
                    <motion.button
                        initial={{ x: -20, opacity: 0 }}
                        animate={{ x: 0, opacity: 1 }}
                        onClick={() => router.push('/search')}
                        className="w-16 h-16 rounded-2xl bg-white shadow-2xl border border-white/40 flex items-center justify-center hover:scale-110 active:scale-95 transition-all group overflow-hidden relative"
                        aria-label="Back to search listings"
                    >
                        <div className="absolute inset-0 bg-gradient-to-br from-zinc-100 to-transparent opacity-50"></div>
                        <span className="text-2xl font-black relative z-10 group-hover:-translate-x-1 transition-transform">←</span>
                    </motion.button>
                    
                    <motion.div 
                        initial={{ x: 20, opacity: 0 }}
                        animate={{ x: 0, opacity: 1 }}
                        className="flex gap-4"
                    >
                        <button
                            onClick={handleToggleWishlist}
                            className="w-16 h-16 rounded-2xl bg-white shadow-2xl border border-white/40 flex items-center justify-center hover:scale-110 active:scale-95 transition-all"
                            aria-label={property.is_saved ? "Remove from wishlist" : "Save to wishlist"}
                        >
                            <Heart className={`w-6 h-6 transition-colors ${property.is_saved ? 'fill-rose-500 text-rose-500' : 'text-zinc-400 hover:text-rose-500'}`} />
                        </button>
                        
                        <button
                            onClick={handleShare}
                            className="w-16 h-16 rounded-2xl bg-white shadow-2xl border border-white/40 flex items-center justify-center hover:scale-110 active:scale-95 transition-all text-zinc-400 hover:text-zinc-900"
                            aria-label="Share property link"
                        >
                            <Share2 className="w-6 h-6" />
                        </button>

                        {isOwner && (
                            <>
                                <button
                                    onClick={() => router.push(`/properties/${propertyId}/edit`)}
                                    className="px-8 py-4 bg-zinc-100 text-zinc-900 rounded-2xl hover:scale-105 active:scale-95 text-xs font-black uppercase tracking-[0.2em] transition-all"
                                >
                                    {t('property.actions.edit', undefined, 'Configure')}
                                </button>
                                <button
                                    onClick={handleDelete}
                                    className="px-8 py-4 bg-zinc-100 text-zinc-900 rounded-2xl hover:scale-105 active:scale-95 text-xs font-black uppercase tracking-[0.2em] transition-all border border-zinc-200"
                                >
                                    {t('property.actions.delete', undefined, 'Terminate')}
                                </button>
                            </>
                        )}
                    </motion.div>
                </header>

                <main>
                    {/* Status Grid */}
                    <motion.div 
                        initial={{ y: 20, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ delay: 0.1 }}
                        className="mb-10 flex flex-wrap items-center gap-4"
                    >
                        <div className={`px-6 py-2 rounded-full text-xs font-black uppercase tracking-[0.3em] backdrop-blur-3xl shadow-2xl border ${property.status === 'active' ? 'bg-zinc-900 border-zinc-900 text-white' : 'bg-zinc-100 border-zinc-200 text-zinc-600'}`}>
                            {property.status === 'active' ? t('property.status.published', undefined, 'Market Active') : t('property.status.draft', undefined, 'Draft Protocol')}
                        </div>
                        {property.caf_eligible && (
                            <div className="px-6 py-2 rounded-full text-xs font-black uppercase tracking-[0.3em] bg-zinc-100 border border-zinc-200 text-zinc-900 shadow-2xl">
                                {t('property.pricing.cafEligible', undefined, 'CAF Approved')}
                            </div>
                        )}
                        {property.natural_risks_compliant && (
                            <div className="px-6 py-2 rounded-full text-xs font-black uppercase tracking-[0.3em] bg-green-50 border border-green-200 text-green-800 shadow-2xl">
                                ERP/ERNMT Compliant
                            </div>
                        )}
                        <div className="px-6 py-2 rounded-full text-xs font-black uppercase tracking-[0.3em] bg-white/50 backdrop-blur-3xl border border-white/20 text-zinc-400">
                            {t(`properties.new.types.${property.property_type}`, undefined, property.property_type)}
                        </div>
                    </motion.div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
                        {/* Left Column - Deep Tech Details */}
                        <div className="lg:col-span-8 space-y-12">
                            {/* Cinema Gallery */}
                            <motion.div 
                                initial={{ y: 40, opacity: 0 }}
                                whileInView={{ y: 0, opacity: 1 }}
                                viewport={{ once: true }}
                                className="glass-card !p-0 rounded-[3.5rem] shadow-[0_60px_120px_-20px_rgba(0,0,0,0.15)] border-zinc-100 overflow-hidden group relative"
                            >
                                {galleryPhotos && galleryPhotos.length > 0 && activePhoto ? (
                                    <div className="relative w-full aspect-[16/9] lg:aspect-[21/9]">
                                        <Image
                                            key={activePhotoIdx}
                                            src={resolveMediaUrl(activePhoto)}
                                            alt={`${property.title} - ${getRoomLabel(activePhoto) || 'View'}`}
                                            fill
                                            priority={activePhotoIdx === 0}
                                            unoptimized
                                            className="object-cover transition-transform duration-700"
                                            sizes="(max-width: 1200px) 100vw, 1200px"
                                        />
                                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20" />
                                        
                                        <div className="absolute top-8 left-8 flex flex-wrap gap-3">
                                            {getRoomLabel(activePhoto) && (
                                                <div className="px-6 py-3 bg-white/10 backdrop-blur-3xl border border-white/20 rounded-2xl text-xs font-black uppercase tracking-[0.3em] text-white shadow-2xl">
                                                    {getRoomLabel(activePhoto)}
                                                </div>
                                            )}
                                            {getGpsVerified(activePhoto) && (
                                                <div className="flex items-center gap-2 px-6 py-3 bg-white/10 backdrop-blur-3xl border border-white/20 rounded-2xl text-xs font-black uppercase tracking-[0.3em] text-white shadow-2xl">
                                                    <ShieldCheck className="w-3.5 h-3.5" />
                                                    {t('property.media.gpsVerified', undefined, 'GPS-verified')}
                                                </div>
                                            )}
                                        </div>

                                        <div className="absolute bottom-8 right-8 flex gap-3 z-20">
                                            <button
                                                onClick={() => setActivePhotoIdx(i => i === 0 ? galleryPhotos.length - 1 : i - 1)}
                                                className="w-14 h-14 rounded-2xl bg-white/10 backdrop-blur-3xl border border-white/20 text-white flex items-center justify-center hover:bg-white/20 transition-all font-bold"
                                                aria-label="Previous photo"
                                            >
                                                ←
                                            </button>
                                            <button
                                                onClick={() => setActivePhotoIdx(i => i === galleryPhotos.length - 1 ? 0 : i + 1)}
                                                className="w-14 h-14 rounded-2xl bg-white/10 backdrop-blur-3xl border border-white/20 text-white flex items-center justify-center hover:bg-white/20 transition-all font-bold"
                                                aria-label="Next photo"
                                            >
                                                →
                                            </button>
                                        </div>

                                        <div className="absolute bottom-8 left-8 text-white/60 text-xs font-black uppercase tracking-[0.4em]">
                                            {activePhotoIdx + 1} / {galleryPhotos.length}
                                        </div>
                                    </div>
                                ) : walkthroughVideo ? (
                                    <div className="relative w-full aspect-[16/9] lg:aspect-[21/9] bg-zinc-900">
                                        <video
                                            src={resolveMediaUrl(walkthroughVideo)}
                                            className="w-full h-full object-cover"
                                            controls
                                            playsInline
                                            preload="metadata"
                                        />
                                    </div>
                                ) : (
                                    <div className="aspect-[16/9] bg-zinc-100 flex items-center justify-center">
                                        <span className="text-3xl font-black text-zinc-300 italic tracking-tighter uppercase">{t('property.media.noMedia', undefined, 'Visuals Offline')}</span>
                                    </div>
                                )}
                            </motion.div>

                            {/* Thumbnail strip — room-grouped chip navigation (WP4) */}
                            {galleryPhotos.length > 1 && (
                                <div className="flex gap-4 overflow-x-auto pb-2">
                                    {galleryPhotos.map((photo, i) => (
                                        <button
                                            key={i}
                                            onClick={() => setActivePhotoIdx(i)}
                                            className={`relative shrink-0 w-28 sm:w-32 aspect-[4/3] rounded-2xl overflow-hidden border-2 transition-all ${
                                                i === activePhotoIdx ? 'border-zinc-900 shadow-lg' : 'border-transparent opacity-70 hover:opacity-100'
                                            }`}
                                        >
                                            <Image
                                                src={resolveMediaUrl(photo)}
                                                alt={getRoomLabel(photo) || `${property.title} thumbnail ${i + 1}`}
                                                fill
                                                unoptimized
                                                className="object-cover"
                                                sizes="128px"
                                            />
                                            {getRoomLabel(photo) && (
                                                <span className="absolute bottom-1 left-1 right-1 px-2 py-1 bg-black/60 backdrop-blur text-white text-[9px] font-black uppercase tracking-wider rounded-lg truncate text-center">
                                                    {getRoomLabel(photo)}
                                                </span>
                                            )}
                                        </button>
                                    ))}
                                </div>
                            )}

                            {/* Walkthrough Video Download Section */}
                            {walkthroughVideo && (
                                <motion.div 
                                    initial={{ y: 20, opacity: 0 }}
                                    whileInView={{ y: 0, opacity: 1 }}
                                    viewport={{ once: true }}
                                    className="glass-card !p-8 rounded-[3rem] border-zinc-100 bg-zinc-900 text-white flex flex-col sm:flex-row items-center justify-between gap-6 shadow-2xl"
                                >
                                    <div className="flex items-center gap-6">
                                        <div className="w-16 h-16 rounded-2xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0">
                                            <Video className="w-8 h-8 text-white" />
                                        </div>
                                        <div>
                                            <div className="text-xs font-black uppercase tracking-[0.3em] text-zinc-400 mb-1">
                                                {t('property.videoWalkthrough', undefined, 'Accommodation Walkthrough Video')}
                                            </div>
                                            <div className="text-lg font-black uppercase tracking-tight text-white">
                                                {t('property.videoDownloadHint', undefined, 'Filmed by the owner')}
                                            </div>
                                        </div>
                                    </div>
                                    <a
                                        href={resolveMediaUrl(walkthroughVideo)}
                                        download={`roomivo_walkthrough_${property.id}.mp4`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="px-8 py-5 bg-white text-zinc-900 font-black text-xs uppercase tracking-[0.3em] rounded-2xl flex items-center gap-3 shadow-xl hover:scale-105 active:scale-95 transition-all shrink-0"
                                    >
                                        <Download className="w-4 h-4 text-zinc-900" />
                                        {t('property.downloadVideo', undefined, 'Download Walkthrough')}
                                    </a>
                                </motion.div>
                            )}

                            {/* Core Identity */}
                            <div className="space-y-6">
                                <h1 className="text-6xl sm:text-8xl font-black tracking-tighter text-zinc-900 uppercase leading-[0.85]">
                                    {decodeHtmlEntities(property.title)}
                                </h1>
                                <div className="flex items-center gap-6 text-zinc-400 font-black text-xs uppercase tracking-[0.4em]">
                                    <span>{property.city}</span>
                                    <span className="w-1 h-1 rounded-full bg-zinc-200" />
                                    <span>{property.size_sqm}m²</span>
                                    <span className="w-1 h-1 rounded-full bg-zinc-200" />
                                    <span>{property.bedrooms} {t('property.bedrooms', undefined, 'Bedrooms')}</span>
                                </div>
                                <p className="text-xl text-zinc-500 font-medium leading-relaxed max-w-4xl whitespace-pre-line">
                                    {decodeHtmlEntities(property.description)}
                                </p>
                            </div>

                            {/* Detail Matrix */}
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-6">
                                {[
                                    { label: t('search.detail.matrix.surface', undefined, 'Surface Area'), value: `${property.size_sqm}m²`, icon: <LayoutGrid className="w-5 h-5 text-zinc-900" /> },
                                    { label: t('search.detail.matrix.bedrooms', undefined, 'Bedrooms'), value: property.bedrooms, icon: <Wind className="w-5 h-5 text-zinc-900" /> },
                                    { label: t('search.detail.matrix.bathrooms', undefined, 'Bathrooms'), value: property.bathrooms ? (Number(property.bathrooms) % 1 === 0 ? Math.round(Number(property.bathrooms)) : property.bathrooms) : 1, icon: <Shield className="w-5 h-5 text-zinc-900" /> },
                                    { 
                                        label: t('search.detail.matrix.floor', undefined, 'Floor Level'), 
                                        value: (property.floor_number !== null && property.floor_number !== undefined && Number(property.floor_number) === 0)
                                            ? (language === 'fr' ? 'Rez-de-chaussée (RDC)' : 'Ground Floor (RDC)') 
                                            : (property.floor_number !== undefined && property.floor_number !== null && !isNaN(Number(property.floor_number)))
                                            ? `${property.floor_number}` 
                                            : (language === 'fr' ? 'Rez-de-chaussée (RDC)' : 'Ground Floor (RDC)'), 
                                        icon: <TrendingUp className="w-5 h-5 text-zinc-900" /> 
                                    }
                                ].map((stat, i) => (
                                    <motion.div 
                                        key={i} 
                                        initial={{ opacity: 0, y: 20 }}
                                        whileInView={{ opacity: 1, y: 0 }}
                                        viewport={{ once: true }}
                                        transition={{ delay: i * 0.1 }}
                                        className="glass-card !p-8 rounded-[2.5rem] border-zinc-100 hover:shadow-2xl transition-all group"
                                    >
                                        <div className="mb-4 p-3 bg-zinc-50 rounded-2xl w-fit group-hover:scale-110 transition-transform">{stat.icon}</div>
                                        <div className="text-xs font-black text-zinc-400 uppercase tracking-widest mb-1">{stat.label}</div>
                                        <div className="text-xl font-black text-zinc-900 uppercase tracking-tighter">{stat.value}</div>
                                    </motion.div>
                                ))}
                            </div>

                            {/* What the owner answered during the walk-through */}
                            <FurnishedNotice
                                propertyId={property.id}
                                furnished={!!property.furnished}
                                missing={property.furnished_missing}
                                unanswered={property.furnished_unanswered}
                                isOwner={isOwner}
                            />
                            <GoodToKnowPanel
                                answers={property.walkthrough_answers}
                                flatmates={property.flatmates}
                                isColocation={property.is_colocation}
                                bedrooms={bedroomCount(property.room_details)}
                            />
                            {!isOwner && (
                                <QuestionBox
                                    propertyId={property.id}
                                    answers={property.walkthrough_answers}
                                    flatmates={property.flatmates}
                                    isColocation={property.is_colocation}
                                    bedrooms={bedroomCount(property.room_details)}
                                    withAuth={executeWithAuth}
                                />
                            )}

                            {/* Room availability table (WP2) — one row per colocation bedroom */}
                            {property.is_colocation && property.room_details && property.room_details.length > 0 && (
                                <motion.div
                                    initial={{ opacity: 0, y: 20 }}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    viewport={{ once: true }}
                                    className="glass-card !p-10 rounded-[3rem] border-zinc-100"
                                >
                                    <h2 className="text-xs font-black text-zinc-400 uppercase tracking-[0.4em] mb-6">
                                        {t('property.rooms.title', undefined, 'Chambres')}
                                    </h2>
                                    <div className="space-y-3">
                                        {property.room_details.map((room, idx) => {
                                            const surface = room.surface || room.surface_sqm || room.size_sqm;
                                            const occupied = room.status === 'occupied';
                                            return (
                                                <div
                                                    key={idx}
                                                    className="flex items-center justify-between gap-4 p-4 bg-zinc-50 rounded-2xl border border-zinc-100"
                                                >
                                                    <div className="min-w-0">
                                                        <p className="font-black text-zinc-900">
                                                            {room.label || t('property.create.layout.bedroomTitle', { number: idx + 1 }, `Chambre ${idx + 1}`)}
                                                            {surface ? ` — ${surface}m²` : ''}
                                                        </p>
                                                        {!occupied && room.available_from && (
                                                            <p className="text-xs text-zinc-500">
                                                                {t('listing.availableFrom', undefined, 'Disponible à partir du')}{' '}
                                                                {new Intl.DateTimeFormat(language === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(room.available_from))}
                                                            </p>
                                                        )}
                                                    </div>
                                                    <div className="flex items-center gap-3 shrink-0">
                                                        {typeof room.monthly_rent === 'number' && (
                                                            <span className="font-black text-zinc-900">{euros(room.monthly_rent, language)}</span>
                                                        )}
                                                        <span
                                                            className={`px-3 py-1.5 rounded-full text-xs font-black uppercase tracking-widest ${
                                                                occupied ? 'bg-zinc-200 text-zinc-500' : 'bg-emerald-100 text-emerald-700'
                                                            }`}
                                                        >
                                                            {occupied
                                                                ? t('property.rooms.status.occupied', undefined, 'Occupée')
                                                                : t('property.rooms.status.available', undefined, 'Disponible')}
                                                        </span>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </motion.div>
                            )}

                            {/* Landlord card (WP3) — who is behind this listing */}
                            {property.landlord_bio && (
                                <motion.div
                                    initial={{ opacity: 0, y: 20 }}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    viewport={{ once: true }}
                                    className="glass-card !p-10 rounded-[3rem] border-zinc-100"
                                >
                                    <h2 className="text-xs font-black text-zinc-400 uppercase tracking-[0.4em] mb-6">
                                        {t('bio.landlordCard.title', undefined, 'Qui propose ce logement')}
                                    </h2>
                                    <div className="flex items-start gap-5">
                                        <div className="w-14 h-14 bg-zinc-900 rounded-2xl flex items-center justify-center text-xl text-white font-black shrink-0">
                                            {(property.landlord_first_name || '?').charAt(0)}
                                        </div>
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2 flex-wrap mb-1">
                                                {property.landlord_first_name && (
                                                    <span className="text-lg font-black text-zinc-900">{property.landlord_first_name}</span>
                                                )}
                                                {property.landlord_identity_verified && (
                                                    <span className="inline-flex items-center gap-1 px-3 py-1 bg-zinc-900 text-white text-xs font-black uppercase tracking-widest rounded-full">
                                                        <BadgeCheck className="w-3 h-3" />
                                                        {t('bio.landlordCard.identityVerified', undefined, 'Identité vérifiée')}
                                                    </span>
                                                )}
                                            </div>
                                            {property.landlord_member_since && (
                                                <p className="text-xs font-bold text-zinc-400 uppercase tracking-widest mb-3">
                                                    {t('bio.landlordCard.memberSince', undefined, 'Membre depuis')}{' '}
                                                    {new Intl.DateTimeFormat(language === 'fr' ? 'fr-FR' : 'en-GB', { month: 'long', year: 'numeric' }).format(new Date(property.landlord_member_since))}
                                                </p>
                                            )}
                                            <p className="text-sm text-zinc-600 leading-relaxed">{property.landlord_bio}</p>
                                            {!property.landlord_identity_verified && (
                                                <p className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                                                    <strong>{t('bio.landlordCard.identityNotChecked')}</strong>{' '}
                                                    {t('bio.landlordCard.payNothing')}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </motion.div>
                            )}

                            {/* Rent Control breakdown (ALUR / ELAN) */}
                            {property.loyer_reference !== undefined && property.loyer_reference !== null && (
                                <motion.div 
                                    initial={{ opacity: 0, y: 20 }}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    viewport={{ once: true }}
                                    className="glass-card !p-12 rounded-[3rem] border-zinc-100 relative overflow-hidden"
                                >
                                    <h2 className="text-2xl font-black uppercase tracking-tighter mb-6 flex items-center gap-4">
                                        <TrendingUp className="w-6 h-6 text-zinc-900" />
                                        Rent Control Compliance
                                    </h2>
                                    <p className="text-sm text-zinc-500 font-medium leading-relaxed mb-8">
                                        This property complies with French rent control laws (Loi ALUR/ELAN) regulating rent amounts in high-demand rental zones (zones tendues).
                                    </p>
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                                        <div className="p-6 bg-zinc-50 rounded-2xl">
                                            <div className="text-xs font-black text-zinc-400 uppercase tracking-widest mb-1">
                                                Reference Rent (Base)
                                            </div>
                                            <div className="text-lg font-black text-zinc-900">
                                                {euros(property.loyer_reference, language)}/m²
                                            </div>
                                        </div>
                                        <div className="p-6 bg-zinc-50 rounded-2xl">
                                            <div className="text-xs font-black text-zinc-400 uppercase tracking-widest mb-1">
                                                Reference Rent (Capped Max)
                                            </div>
                                            <div className="text-lg font-black text-zinc-900">
                                                {euros(property.loyer_reference_majore ?? 0, language)}/m²
                                            </div>
                                        </div>
                                        <div className="p-6 bg-zinc-50 rounded-2xl">
                                            <div className="text-xs font-black text-zinc-400 uppercase tracking-widest mb-1">
                                                Loi ALUR Rent Supplement
                                            </div>
                                            <div className="text-lg font-black text-zinc-900">
                                                {euros(property.complement_de_loyer || 0, language)}/{t('properties.new.steps.review.perMonth', undefined, 'mo')}
                                            </div>
                                        </div>
                                    </div>
                                    {property.complement_de_loyer && property.complement_de_loyer > 0 && (
                                        <div className="mt-6 p-6 bg-amber-50/50 border border-amber-200/50 rounded-2xl text-xs font-medium text-amber-800">
                                            <div className="font-black uppercase tracking-wider mb-1 flex items-center gap-2">
                                                <AlertTriangle className="w-4 h-4 text-amber-600" />
                                                Rent Supplement Justification
                                            </div>
                                            {property.complement_de_loyer_justification || 'No justification provided.'}
                                        </div>
                                    )}
                                </motion.div>
                            )}

                            {/* Room Details / Habitable Spaces */}
                            {property.room_details && property.room_details.length > 0 && (
                                <motion.div 
                                    initial={{ opacity: 0, y: 20 }}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    viewport={{ once: true }}
                                    className="glass-card !p-12 rounded-[3rem] border-zinc-100"
                                >
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
                                        <h2 className="text-2xl font-black uppercase tracking-tighter flex items-center gap-4">
                                            <Building2 className="w-6 h-6 text-zinc-900" />
                                            {t('property.roomsTitle', undefined, 'Habitable Configuration & Rooms')}
                                        </h2>
                                        <div className="px-4 py-2 bg-zinc-100 rounded-full text-xs font-black uppercase tracking-widest text-zinc-600 self-start sm:self-auto">
                                            {property.room_details.filter((r) => r.status !== 'occupied').length} / {property.room_details.length} {t('property.roomsAvailable', undefined, 'Rooms Available')}
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                        {property.room_details.map((room, index: number) => {
                                            const isOccupied = room.status === 'occupied';
                                            return (
                                                <div key={index} className={`p-6 rounded-2xl border flex justify-between items-center transition-all ${isOccupied ? 'bg-zinc-100/60 border-zinc-200 opacity-60' : 'bg-zinc-50 border-zinc-100 shadow-sm'}`}>
                                                    <div>
                                                        <div className="flex items-center gap-2 mb-1">
                                                            <span className="text-xs font-black text-zinc-400 uppercase tracking-widest">
                                                                {room.room_type || `Space ${index + 1}`}
                                                            </span>
                                                            {isOccupied ? (
                                                                <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-zinc-200 text-zinc-600">
                                                                    {t('property.occupied', undefined, 'Occupied')}
                                                                </span>
                                                            ) : (
                                                                <span className="px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-800">
                                                                    {t('property.available', undefined, 'Available')}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="text-sm font-black text-zinc-900 uppercase">
                                                            {room.label || `Bedroom ${index + 1}`}
                                                        </div>
                                                        {!isOccupied && (
                                                            <div className="text-xs font-bold text-emerald-700 mt-1">
                                                                Available from: {room.available_from || (property as any).available_from || 'Now'}
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div className="text-right">
                                                        <div className="text-sm font-black text-zinc-900">
                                                            {(room.surface || room.surface_sqm || room.size_sqm) ? `${room.surface || room.surface_sqm || room.size_sqm} m²` : ''}
                                                        </div>
                                                        <div className="text-xs font-black text-zinc-400 uppercase tracking-widest">
                                                            {room.furnished ? 'Furnished' : 'Unfurnished'}
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </motion.div>
                            )}

                            {/* Energy & Compliance */}
                            <motion.div 
                                initial={{ opacity: 0, y: 20 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true }}
                                className="glass-card !p-12 rounded-[3rem] border-zinc-100 relative overflow-hidden"
                            >
                                <div className="absolute top-0 right-0 w-64 h-64 bg-zinc-900/5 rounded-full blur-[80px] -translate-y-1/2 translate-x-1/2 pointer-events-none"></div>
                                <h2 className="text-2xl font-black uppercase tracking-tighter mb-10 flex items-center gap-4">
                                    <Zap className="w-6 h-6 text-zinc-900" />
                                    {t('property.energyTitle', undefined, 'Energy Intelligence')}
                                </h2>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-12">
                                    <div className="flex items-center gap-8">
                                        <div className={`w-24 h-24 rounded-3xl flex items-center justify-center text-3xl font-black text-white shadow-2xl relative ${
                                            property.dpe_rating === 'A' ? 'bg-green-600 shadow-green-900/20' : 
                                            property.dpe_rating === 'B' ? 'bg-green-500 shadow-green-900/20' : 
                                            property.dpe_rating === 'C' ? 'bg-lime-500 shadow-green-900/20' :
                                            property.dpe_rating === 'D' ? 'bg-yellow-500 shadow-zinc-900/20' :
                                            property.dpe_rating === 'E' ? 'bg-orange-500 shadow-zinc-900/20' :
                                            property.dpe_rating === 'F' ? 'bg-red-500 shadow-zinc-900/20' :
                                            'bg-red-700 shadow-zinc-900/20'
                                        }`}>
                                            {property.dpe_rating || 'N/A'}
                                            <div className="absolute -bottom-2 -right-2 w-8 h-8 bg-white rounded-full border border-zinc-100 flex items-center justify-center shadow-lg">
                                                <Shield className={`w-4 h-4 ${property.dpe_rating === 'A' || property.dpe_rating === 'B' ? 'text-green-600' : 'text-zinc-400'}`} />
                                            </div>
                                        </div>
                                        <div>
                                            <div className="text-xs font-black text-zinc-400 uppercase tracking-widest mb-1">{t('properties.new.details.energyRatingTitle', undefined, 'Energy Performance (DPE)')}</div>
                                            <div className="text-sm font-black text-zinc-900">{property.dpe_value || 0} kWh/m²/year</div>
                                            {property.dpe_rating === 'G' && (
                                                <div className="text-xs font-bold text-red-600 uppercase tracking-wider mt-1">
                                                    Banned from publishing under French Energy Passoire laws
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-8">
                                        <div className="w-24 h-24 rounded-3xl bg-zinc-900 flex items-center justify-center text-3xl font-black text-white shadow-2xl shadow-zinc-900/20">
                                            {property.ges_rating || 'N/A'}
                                        </div>
                                        <div>
                                            <div className="text-xs font-black text-zinc-400 uppercase tracking-widest mb-1">{t('properties.new.details.gesLabel', undefined, 'GHG Emissions (GES)')}</div>
                                            <div className="text-sm font-black text-zinc-900">{property.ges_value || 0} kgCO₂/m²/year</div>
                                        </div>
                                    </div>
                                </div>
                            </motion.div>

                            {/* Amenities and Features */}
                            {(amenities.length > 0 || customAmenities.length > 0) && (
                                <motion.div 
                                    initial={{ opacity: 0, y: 20 }}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    viewport={{ once: true }}
                                    className="glass-card !p-12 rounded-[3rem] border-zinc-100"
                                >
                                    <h2 className="text-2xl font-black uppercase tracking-tighter mb-8 flex items-center gap-4">
                                        <LayoutGrid className="w-6 h-6 text-zinc-900" />
                                        {t('property.amenitiesTitle', undefined, 'Amenities & Features')}
                                    </h2>
                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-6">
                                        {amenities.map((item: string, i: number) => (
                                            <div key={i} className="flex items-center gap-3">
                                                <div className="w-6 h-6 rounded-lg bg-zinc-100 flex items-center justify-center">
                                                    <Check className="w-4 h-4 text-zinc-900" />
                                                </div>
                                                <span className="text-xs font-black text-zinc-600 uppercase tracking-widest">{t(`properties.amenity.${item}`, undefined, item)}</span>
                                            </div>
                                        ))}
                                        {customAmenities.map((item: string, i: number) => (
                                            <div key={`custom-${i}`} className="flex items-center gap-3">
                                                <div className="w-6 h-6 rounded-lg bg-zinc-100 flex items-center justify-center">
                                                    <Check className="w-4 h-4 text-zinc-900" />
                                                </div>
                                                <span className="text-xs font-black text-zinc-600 uppercase tracking-widest">{item}</span>
                                            </div>
                                        ))}
                                    </div>
                                </motion.div>
                            )}

                            {/* Transit & Points of Interest Connectivity */}
                            {(publicTransport.length > 0 || nearbyLandmarks.length > 0) && (
                                <motion.div 
                                    initial={{ opacity: 0, y: 20 }}
                                    whileInView={{ opacity: 1, y: 0 }}
                                    viewport={{ once: true }}
                                    className="glass-card !p-12 rounded-[3rem] border-zinc-100"
                                >
                                    <h2 className="text-2xl font-black uppercase tracking-tighter mb-8 flex items-center gap-4">
                                        <Navigation className="w-6 h-6 text-zinc-900" />
                                        Neighborhood Connectivity
                                    </h2>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-12">
                                        {publicTransport.length > 0 && (
                                            <div className="space-y-6">
                                                <h3 className="text-xs font-black text-zinc-400 uppercase tracking-[0.2em]">{t('property.transport', undefined, 'Public Transit')}</h3>
                                                <div className="space-y-4">
                                                    {publicTransport.map((item: any, i: number) => (
                                                        <div key={i} className="flex items-center justify-between py-2 border-b border-zinc-100">
                                                            <span className="text-xs font-black text-zinc-700 uppercase tracking-wider">{item.line || item}</span>
                                                            <span className="text-xs text-zinc-500 font-medium">{item.distance || '5 min walk'}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                        {nearbyLandmarks.length > 0 && (
                                            <div className="space-y-6">
                                                <h3 className="text-xs font-black text-zinc-400 uppercase tracking-[0.2em]">{t('property.landmarks', undefined, 'Points of Interest')}</h3>
                                                <div className="space-y-4">
                                                    {nearbyLandmarks.map((item: any, i: number) => (
                                                        <div key={i} className="flex items-center justify-between py-2 border-b border-zinc-100">
                                                            <span className="text-xs font-black text-zinc-700 uppercase tracking-wider">{item.name || item}</span>
                                                            <span className="text-xs text-zinc-500 font-medium">{item.distance || '10 min walk'}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                </motion.div>
                            )}

                            {/* Landlord Criteria */}
                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true }}
                                className="glass-card !p-12 rounded-[3rem] border-zinc-100 space-y-10"
                            >
                                <h2 className="text-2xl font-black uppercase tracking-tighter flex items-center gap-4">
                                    <Users className="w-6 h-6 text-zinc-900" />
                                    {t('property.criteria.title', undefined, 'Landlord criteria')}
                                </h2>

                                <div className="space-y-6">
                                    <h3 className="text-xs font-black text-zinc-400 uppercase tracking-[0.2em]">
                                        {t('property.criteria.whatLandlordRequires', undefined, 'What this landlord requires')}
                                    </h3>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                                        <div className="flex items-center justify-between py-2 border-b border-zinc-100">
                                            <span className="text-xs font-black text-zinc-700 uppercase tracking-wider">
                                                {t('property.criteria.minLeaseDuration', undefined, 'Minimum lease duration')}
                                            </span>
                                            <span className="text-xs text-zinc-500 font-bold">
                                                {property.lease_duration_months
                                                    ? t('property.criteria.months', { count: property.lease_duration_months })
                                                    : t('property.criteria.flexible', undefined, 'Flexible')}
                                            </span>
                                        </div>
                                        <div className="flex items-center justify-between py-2 border-b border-zinc-100">
                                            <span className="text-xs font-black text-zinc-700 uppercase tracking-wider">
                                                {t('property.criteria.guarantorRequired', undefined, 'Guarantor required')}
                                            </span>
                                            <span className="text-xs text-zinc-500 font-bold">
                                                {property.guarantor_required
                                                    ? t('property.guarantor.required', undefined, 'Required')
                                                    : t('property.guarantor.notRequired', undefined, 'Not required')}
                                            </span>
                                        </div>
                                        {property.guarantor_required && (property.accepted_guarantor_types?.length ?? 0) > 0 && (
                                            <div className="flex items-center justify-between py-2 border-b border-zinc-100 sm:col-span-2">
                                                <span className="text-xs font-black text-zinc-700 uppercase tracking-wider">
                                                    {t('property.create.pricing.guarantor.typesLabel', undefined, 'Accepted Guarantors')}
                                                </span>
                                                <span className="text-xs text-zinc-500 font-bold">
                                                    {property.accepted_guarantor_types!.map((g: string) => t(`property.guarantor.${g}`, undefined, g)).join(', ')}
                                                </span>
                                            </div>
                                        )}
                                        {property.guarantor_required && property.guarantor_income_multiple && (
                                            <div className="flex items-center justify-between py-2 border-b border-zinc-100 sm:col-span-2">
                                                <span className="text-xs font-black text-zinc-700 uppercase tracking-wider">
                                                    {t('property.create.pricing.guarantor.incomeMultipleLabel', undefined, 'Required income multiple (x rent)')}
                                                </span>
                                                <span className="text-xs text-zinc-500 font-bold">
                                                    {t('property.criteria.guarantorIncomeMultiple', { multiple: property.guarantor_income_multiple })}
                                                </span>
                                            </div>
                                        )}
                                        {(property.accepted_tenant_types?.length ?? 0) > 0 && (
                                            <div className="flex items-center justify-between py-2 border-b border-zinc-100 sm:col-span-2">
                                                <span className="text-xs font-black text-zinc-700 uppercase tracking-wider">
                                                    {t('property.criteria.acceptedTenantTypes', undefined, 'Accepted tenant types')}
                                                </span>
                                                <span className="text-xs text-zinc-500 font-bold capitalize">
                                                    {property.accepted_tenant_types!.map((tt: string) => t(`settings.preferences.options.${tt}`, undefined, tt)).join(', ')}
                                                </span>
                                            </div>
                                        )}
                                    </div>
                                </div>

                                <div className="space-y-6 pt-6 border-t border-zinc-100">
                                    <h3 className="text-xs font-black text-zinc-400 uppercase tracking-[0.2em] flex items-center gap-2">
                                        <ShieldCheck className="w-4 h-4" />
                                        {t('property.criteria.howToProve', undefined, 'How you prove it')}
                                    </h3>
                                    <ul className="space-y-3 text-xs text-zinc-500 font-medium leading-relaxed">
                                        <li>{t('property.criteria.identityMedium', undefined, "Identity verified via Roomivo — MEDIUM assurance (OCR + selfie liveness), FR and INTL rails both supported.")}</li>
                                        <li>{t('property.criteria.solvencyMedium', undefined, "Solvency verified via avis d'imposition 2D-Doc (FR) or funds-coverage rail (INTL) — both MEDIUM.")}</li>
                                        {property.guarantor_required && (
                                            <li>{t('property.criteria.guarantorMedium', undefined, "Guarantor certificates (Visale/Garantme) verified — MEDIUM.")}</li>
                                        )}
                                    </ul>
                                </div>
                            </motion.div>

                            {/* Location Intelligence */}
                            {property.latitude && property.longitude && (
                                <motion.div 
                                    initial={{ opacity: 0 }}
                                    whileInView={{ opacity: 1 }}
                                    viewport={{ once: true }}
                                    className="space-y-8"
                                >
                                    <h2 className="text-2xl font-black uppercase tracking-tighter flex items-center gap-4">
                                        <MapPin className="w-6 h-6 text-zinc-900" />
                                        {t('property.locationTitle', undefined, 'Location')}
                                    </h2>
                                    {!property.address_line1 && (
                                        <p className="text-sm text-zinc-600">{t('property.locationApproximate')}</p>
                                    )}
                                    <NeighborhoodMap
                                        lat={property.latitude}
                                        lng={property.longitude}
                                        address={fullAddress}
                                        publicTransport={publicTransport}
                                    />
                                </motion.div>
                            )}
                        </div>

                        {/* Right Column - Transaction Center */}
                        <div className="lg:col-span-4 space-y-8">
                            <motion.div
                                initial={{ y: 40, opacity: 0 }}
                                animate={{ y: 0, opacity: 1 }}
                                transition={{ delay: 0.3 }}
                                className="glass-card !p-6 sm:!p-8 sticky top-28 shadow-[0_30px_60px_-15px_rgba(0,0,0,0.1)] border border-zinc-200/80 rounded-[2.5rem] relative overflow-hidden bg-white/95 backdrop-blur-xl"
                            >
                                <div className="absolute top-0 inset-x-0 h-1.5 bg-zinc-900 rounded-t-[2.5rem]" />
                                
                                <div className="text-center mb-8 pt-2">
                                    <div className="flex items-baseline justify-center gap-1.5 flex-wrap">
                                        <span className="text-4xl sm:text-5xl font-black text-zinc-900 tracking-tighter">{euros(property.monthly_rent, language)}</span>
                                        <span className="text-xs font-black text-zinc-400 uppercase tracking-widest">{t('search.property.mo', undefined, '/ Month')}</span>
                                    </div>
                                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-zinc-100 rounded-full mt-2">
                                        <div className="w-2 h-2 rounded-full bg-zinc-900" />
                                        <span className="text-[11px] font-black text-zinc-600 uppercase tracking-wider">
                                            {property.charges_included ? t('property.price.included', undefined, 'All-Inclusive') : t('property.price.excluded', undefined, 'Rent + Charges')}
                                        </span>
                                    </div>
                                </div>

                                <div className="space-y-4 mb-8">
                                    {[
                                        { label: t('property.price.deposit', undefined, 'Security Deposit'), value: euros(property.deposit || 0, language) },
                                        { label: t('property.price.charges', undefined, 'Monthly Charges'), value: euros(property.charges || 0, language) },
                                        { label: t('property.guarantor.title', undefined, 'Guarantor Protocol'), value: property.guarantor_required ? t('property.guarantor.required', undefined, 'Required') : t('property.guarantor.notRequired', undefined, 'Flexible') },
                                        { label: t('property.status.available', undefined, 'Available From'), value: property.available_from ? new Date(property.available_from).toLocaleDateString() : t('common.immediate', undefined, 'Immediate') }
                                    ].map((item, i) => (
                                        <div key={i} className="flex justify-between items-center pb-3 border-b border-zinc-100 last:border-0 last:pb-0 gap-2">
                                            <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider shrink-0">{item.label}</span>
                                            <span className="text-xs sm:text-sm font-black text-zinc-900 uppercase tracking-tight text-right truncate">{item.value}</span>
                                        </div>
                                    ))}
                                </div>

                                {!isOwner ? (
                                    <div className="space-y-3">
                                        <button 
                                            onClick={() => executeWithAuth(() => setIsApplying(true))}
                                            className="w-full py-4 bg-zinc-900 text-white text-xs font-black uppercase tracking-[0.3em] rounded-2xl shadow-xl hover:scale-[1.02] active:scale-95 transition-all group overflow-hidden relative"
                                        >
                                            <div className="absolute inset-0 bg-zinc-800 translate-y-full group-hover:translate-y-0 transition-transform duration-500" />
                                            <span className="relative z-10">{t('property.actions.apply', undefined, 'Initialize Application')}</span>
                                        </button>
                                        <button 
                                            onClick={() => executeWithAuth(askLandlord)}
                                            className="w-full py-4 bg-zinc-100 text-zinc-900 text-xs font-black uppercase tracking-[0.3em] rounded-2xl hover:bg-zinc-200 transition-all"
                                        >
                                            {t('property.actions.message', undefined, 'Open Channel')}
                                        </button>
                                        <Link
                                            href={`/report?listing=${property.id}`}
                                            className="block pt-2 text-center text-xs font-bold text-zinc-500 underline hover:text-zinc-900"
                                        >
                                            {t('report.link')}
                                        </Link>
                                    </div>
                                ) : (
                                    <div className="space-y-4">
                                        <div className="p-4 bg-zinc-50 rounded-2xl border border-zinc-200/60 text-center">
                                            <div className="text-3xl font-black text-zinc-900 tracking-tighter mb-0.5">{property.views_count}</div>
                                            <div className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">{t('property.status.views', undefined, 'Global Views')}</div>
                                        </div>
                                        <button 
                                            onClick={() => router.push(`/properties/${propertyId}/edit`)}
                                            className="w-full py-4 border-2 border-zinc-200 rounded-2xl text-xs font-black uppercase tracking-[0.2em] hover:border-zinc-900 transition-all"
                                        >
                                            {t('property.actions.edit', undefined, 'Update Protocol')}
                                        </button>
                                    </div>
                                )}
                            </motion.div>

                            {/* Integrated Tools */}
                            <div className="glass-card !p-6 sm:!p-8 rounded-[2.5rem] border border-zinc-200/80 bg-white/95 backdrop-blur-xl">
                                <h3 className="text-lg font-black uppercase tracking-tighter mb-6 italic">{t('dashboard.landlord.sections.portfolio', undefined, 'Management Suite')}</h3>
                                {isOwner ? (
                                    <div className="space-y-10">
                                        <VisitScheduler
                                            propertyId={property.id}
                                            rooms={(property.room_details || []).map((_: any, i: number) => ({
                                                label: `${t('property.bedroom', undefined, 'Bedroom')} ${i + 1}`,
                                                index: i,
                                            }))}
                                        />
                                        <div className="pt-10 border-t border-zinc-100">
                                            <LeaseManager propertyId={property.id} monthlyRent={property.monthly_rent} />
                                        </div>
                                    </div>
                                ) : (
                                    <div 
                                        onClick={(e) => {
                                            if (!user) {
                                                e.preventDefault();
                                                e.stopPropagation();
                                                executeWithAuth(() => {});
                                            }
                                        }}
                                        className={!user ? 'cursor-pointer' : ''}
                                    >
                                        <VisitBookingWizard
                                            propertyId={property.id}
                                            rooms={(property.room_details || []).map((_: any, i: number) => ({
                                                label: `${t('property.bedroom', undefined, 'Bedroom')} ${i + 1}`,
                                                index: i,
                                            }))}
                                        />
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </main>

                {/* Application Modal */}
                {isApplying && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
                        <motion.div 
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            onClick={() => setIsApplying(false)}
                            className="absolute inset-0 bg-zinc-950/80 backdrop-blur-2xl"
                        />
                        <motion.div 
                            initial={{ opacity: 0, scale: 0.9, y: 40 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            className="max-w-2xl w-full glass-card !p-12 sm:!p-16 rounded-[4rem] border-white/20 relative z-10 shadow-2xl overflow-hidden"
                        >
                            <div className="absolute top-0 left-0 w-full h-2 bg-zinc-900" />
                            <h2 className="text-4xl font-black tracking-tighter uppercase mb-6 leading-none">
                                {t('property.apply.title', undefined, 'Application Protocol')}
                            </h2>
                            <p className="text-xl text-zinc-500 font-medium leading-relaxed mb-12">
                                {t('property.apply.desc', undefined, 'Introduce yourself to the landlord. A personalized cover letter increases your chances by 60%.')}
                            </p>
                            
                            <textarea
                                value={coverLetter}
                                onChange={(e) => setCoverLetter(e.target.value)}
                                placeholder={t('property.apply.placeholder', undefined, 'Describe your profile, lifestyle, and rental duration...')}
                                className="w-full h-48 px-8 py-6 rounded-[2.5rem] bg-zinc-100 border-none focus:ring-2 focus:ring-zinc-900/10 text-lg font-medium text-zinc-900 placeholder:text-zinc-400 transition-all resize-none mb-12 shadow-inner"
                            />

                            <div className="flex gap-6">
                                <button 
                                    onClick={() => setIsApplying(false)}
                                    className="flex-1 py-6 text-xs font-black uppercase tracking-[0.4em] text-zinc-400 hover:text-zinc-900 transition-all"
                                >
                                    {t('property.apply.cancel', undefined, 'Abort')}
                                </button>
                                <button
                                    onClick={handleApply}
                                    disabled={submittingApp}
                                    className="flex-[2] py-6 bg-zinc-900 text-white text-xs font-black uppercase tracking-[0.4em] rounded-[2rem] shadow-2xl hover:scale-105 active:scale-95 transition-all disabled:opacity-50"
                                >
                                    {submittingApp ? t('property.apply.sending', undefined, 'TRANSMITTING...') : t('property.apply.send', undefined, 'Submit Application')}
                                </button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </div>

            {/* Contextual Authentication Modal */}
            {showAuthModal && (
                <ProtectedRoute onClose={() => setShowAuthModal(false)}>
                    <AuthSuccessHandler 
                        onSuccess={() => {
                            setShowAuthModal(false);
                            if (pendingAction) {
                                pendingAction();
                                setPendingAction(null);
                            }
                        }} 
                    />
                </ProtectedRoute>
            )}
        </PremiumLayout>
    );
}

// In-context login success callback wrapper component
function AuthSuccessHandler({ onSuccess }: { onSuccess: () => void }) {
    useEffect(() => {
        onSuccess();
    }, [onSuccess]);
    return null;
}

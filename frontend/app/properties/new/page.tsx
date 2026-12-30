'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/useAuth';
import ProtectedRoute from '@/components/ProtectedRoute';
import PremiumLayout from '@/components/PremiumLayout';
import { useLanguage } from '@/lib/LanguageContext';
import { useToast } from '@/lib/ToastContext';
import { apiClient } from '@/lib/api';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';

import { apiErrorMessage } from '@/lib/apiError';
import { MAX_SURFACE, PropertyFormData } from './steps/types';
import Step1Identity from './steps/Step1Identity';
import Step2Location from './steps/Step2Location';
import Step3Details from './steps/Step3Details';
import Step4Layout from './steps/Step4Layout';
import Step5Pricing from './steps/Step5Pricing';
import Step6Amenities from './steps/Step6Amenities';
import Step7Description from './steps/Step7Description';
import Step8Review from './steps/Step8Review';
import Step9Success from './steps/Step9Success';
import { maxDeposit } from '@/lib/deposit';

export default function NewPropertyPage() {
    const router = useRouter();
    const { user } = useAuth();
    const { t, language } = useLanguage();
    const toast = useToast();
    const reduceMotion = useReducedMotion() ?? false;

    // ── Wizard navigation ──────────────────────────────────────────────
    const [currentStep, setCurrentStep] = useState(1);
    useEffect(() => window.scrollTo(0, 0), [currentStep]);

    // ── Async operation flags ──────────────────────────────────────────
    const [loading, setLoading] = useState(false);
    const [enriching, setEnriching] = useState(false);
    const [publishing, setPublishing] = useState(false);
    const [generatingAi, setGeneratingAi] = useState(false);

    // ── Post-submit state ──────────────────────────────────────────────
    const [propertyId, setPropertyId] = useState<string | null>(null);
    const [mediaSession, setMediaSession] = useState<{ verification_code: string; id: string; expires_at: string } | null>(null);

    // ── Step-specific state ────────────────────────────────────────────
    const [roomAmenityInputs, setRoomAmenityInputs] = useState<Record<number, string>>({});
    const [showRentControl, setShowRentControl] = useState(false);
    const [descriptionEn, setDescriptionEn] = useState('');
    const [descriptionFr, setDescriptionFr] = useState('');
    const [descLanguage, setDescLanguage] = useState<'en' | 'fr'>('en');
    const [declared, setDeclared] = useState(false);

    useEffect(() => {
        if (language === 'fr' || language === 'en') setDescLanguage(language);
    }, [language]);

    // ── Form data ──────────────────────────────────────────────────────
    const [formData, setFormData] = useState<PropertyFormData>({
        title: '',
        property_type: 'apartment',
        description: '',
        address_line1: '',
        address_line2: '',
        city: '',
        postal_code: '',
        country: 'France',
        bedrooms: 1,
        bathrooms: 1,
        size_sqm: 0,
        furnished: false,
        is_colocation: false,
        accommodation_capacity: 1,
        rooms_count: 1,
        room_details: [],
        dpe_rating: '',
        ges_rating: '',
        dpe_value: undefined,
        ges_value: undefined,
        surface_type: 'standard',
        monthly_rent: 0,
        charges_included: false,
        caf_eligible: false,
        guarantor_required: false,
        accepted_guarantor_types: [],
        accepted_tenant_types: [],
        guarantor_income_multiple: undefined,
        amenities: [],
        custom_amenities: [],
        public_transport: [],
        nearby_landmarks: [],
        loyer_reference: undefined,
        loyer_reference_majore: undefined,
        complement_de_loyer: undefined,
        complement_de_loyer_justification: '',
        lease_duration_months: undefined,
        natural_risks_compliant: false,
    });

    const updateFormData = (updates: Partial<PropertyFormData>) =>
        setFormData((prev) => ({ ...prev, ...updates }));

    // ── API helpers ────────────────────────────────────────────────────
    // The address last looked up, so moving on doesn't look it up again.
    const lookedUp = useRef('');

    // Accepts an explicit address so it can run straight off an autocomplete
    // selection (formData is set async and would be stale); falls back to
    // formData when invoked manually via the retry button.
    const handleEnrichLocation = async (override?: { address: string; city: string; postal_code: string; country?: string }) => {
        const addr = override ?? {
            address: formData.address_line1,
            city: formData.city,
            postal_code: formData.postal_code,
            country: formData.country,
        };
        if (!addr.address || !addr.postal_code) {
            toast.warning(t('properties.new.steps.geolocation.enrichNoCoords', undefined, 'Could not determine GPS coordinates. Please select your address from the autocomplete suggestions.'));
            return;
        }
        lookedUp.current = [addr.address, addr.city, addr.postal_code].join('|');
        setEnriching(true);
        try {
            const res = await apiClient.client.post('/location/enrich', {
                address: addr.address,
                city: addr.city,
                postal_code: addr.postal_code,
                country: addr.country || 'France',
            });
            const transport = res.data.public_transport || [];
            const landmarks = res.data.nearby_landmarks || [];
            updateFormData({
                latitude: res.data.latitude,
                longitude: res.data.longitude,
                public_transport: transport,
                nearby_landmarks: landmarks,
            });
            if (res.data.latitude && res.data.longitude) {
                if (!res.data.places_available) {
                    toast.warning(t('properties.new.steps.geolocation.enrichUnavailable'));
                } else if (transport.length === 0 && landmarks.length === 0) {
                    toast.info(t('properties.new.steps.geolocation.enrichNoPois', undefined, 'Location saved, but nearby transit and points of interest could not be fetched right now. You can retry.'));
                } else {
                    toast.success(t('properties.new.steps.geolocation.enrichSuccess', undefined, 'Location geocoded successfully! GPS media verification enabled.'));
                }
            } else {
                toast.warning(t('properties.new.steps.geolocation.enrichNoCoords', undefined, 'Could not determine GPS coordinates. Please select your address from the autocomplete suggestions.'));
            }
        } catch (e) {
            console.error('Enrichment error:', e);
            toast.error(t('properties.new.steps.geolocation.enrichError', undefined, 'Location enrichment failed. Please select your address from the autocomplete dropdown.'));
        } finally {
            setEnriching(false);
        }
    };

    // Autocomplete selection → set the address fields, then auto-run enrichment
    // with the fresh values so the user never has to remember the Enrich button.
    const handleAddressSelect = (result: { address: string; city: string; postal_code: string; lat?: number; lng?: number }) => {
        updateFormData({
            address_line1: result.address,
            city: result.city,
            postal_code: result.postal_code,
            latitude: result.lat,
            longitude: result.lng,
        });
        // Manual "use typed text" entries carry no city/postal_code (Photon had no match) —
        // enriching now would just 404/no-op with a confusing toast. Skip; nextStep() retries
        // enrichment once the user fills in City/Zip and advances.
        if (result.city && result.postal_code) {
            handleEnrichLocation({ address: result.address, city: result.city, postal_code: result.postal_code });
        }
    };

    const handleAiSuggest = async () => {
        if (!formData.address_line1 || !formData.city) {
            toast.info(t('properties.new.steps.narrative.aiSuggestAddressWarning', undefined, 'For a localized description, please enter the address in Step 2 first.'));
        }
        setGeneratingAi(true);
        try {
            const res = await apiClient.client.post('/properties/generate-description', {
                property_type: formData.property_type,
                address: formData.address_line1,
                city: formData.city,
                postal_code: formData.postal_code,
                country: formData.country,
                size_sqm: formData.size_sqm,
                bedrooms: formData.bedrooms,
                bathrooms: formData.bathrooms,
                furnished: formData.furnished,
                rooms_count: formData.rooms_count,
                monthly_rent: formData.monthly_rent,
                amenities: formData.amenities,
                custom_amenities: formData.custom_amenities,
                public_transport: formData.public_transport,
                nearby_landmarks: formData.nearby_landmarks,
                language: descLanguage,
            });
            if (descLanguage === 'en') setDescriptionEn(res.data.description);
            else setDescriptionFr(res.data.description);
            toast.success(t('properties.new.steps.narrative.aiSuggestSuccess'));
        } catch (e: any) {
            console.error('AI suggest error:', e);
            const fallback =
                descLanguage === 'en'
                    ? `${formData.size_sqm} m² home${formData.city ? ` in ${formData.city}` : ''}, ${formData.bedrooms} bedroom(s). Describe what makes it pleasant to live in: light, layout, neighbourhood.`
                    : `Logement de ${formData.size_sqm} m²${formData.city ? ` à ${formData.city}` : ''}, ${formData.bedrooms} chambre(s). Décrivez ce qui le rend agréable à vivre : luminosité, agencement, quartier.`;
            if (descLanguage === 'en') setDescriptionEn(fallback);
            else setDescriptionFr(fallback);
            if (e.response?.status === 401) {
                toast.error(t('auth.loginRequired', undefined, 'Authentication required to generate AI suggestions. Please log in.'));
            } else {
                toast.error(apiErrorMessage(e, t, t('properties.new.steps.narrative.aiSuggestFailed')));
            }
        } finally {
            setGeneratingAi(false);
        }
    };

    const handleSubmit = async () => {
        if (!declared) {
            toast.error(t('properties.new.steps.review.declarationRequired'));
            return;
        }
        setLoading(true);
        try {
            const payload = { ...formData };
            if (payload.dpe_rating === '') payload.dpe_rating = undefined as any;
            if (payload.ges_rating === '') payload.ges_rating = undefined as any;
            if (payload.complement_de_loyer_justification === '') payload.complement_de_loyer_justification = undefined as any;
            const [chosen, other] = descLanguage === 'fr' ? [descriptionFr, descriptionEn] : [descriptionEn, descriptionFr];
            payload.description = chosen.trim() || other.trim();

            let id = propertyId;
            if (id) {
                // Already created on an earlier pass through this step (user went back to
                // fix something) — update the existing draft instead of creating a duplicate.
                await apiClient.client.put(`/properties/${id}`, payload);
            } else {
                const res = await apiClient.client.post('/properties', payload);
                id = res.data.id as string;
                setPropertyId(id);
            }
            if (!mediaSession) {
                const sessionRes = await apiClient.client.post(`/properties/${id}/media-session`);
                setMediaSession(sessionRes.data);
            }
            setCurrentStep(9);
        } catch (e: any) {
            console.error('Submit error:', e);
            toast.error(apiErrorMessage(e, t, t('property.create.errors.createFailed')));
        } finally {
            setLoading(false);
        }
    };

    const handlePublish = async (acknowledgeDpe: boolean | any = false) => {
        if (!propertyId) return;
        const ackBool = typeof acknowledgeDpe === 'boolean' ? acknowledgeDpe : false;
        setPublishing(true);
        try {
            await apiClient.client.post(`/properties/${propertyId}/publish`, {
                acknowledge_dpe_warning: ackBool
            });
            localStorage.removeItem('roomivo_property_draft_v2');
            toast.success(t('properties.new.steps.success.published', undefined, 'Your listing is now live.'));
            router.push('/properties');
        } catch (e: any) {
            console.error('Publish error:', e);
            const detail = e.response?.data?.detail;
            if (detail?.code === 'dpe_acknowledgment_required') {
                if (confirm(t('properties.new.dpeAcknowledgePrompt', undefined, 'Your property has an energy rating warning (passoire énergétique). Do you acknowledge and wish to proceed with publishing?'))) {
                    await handlePublish(true);
                    return;
                }
            }
            if (detail === 'landlord_bio_required') {
                toast.error(t('bio.landlordRequired', undefined, 'Add a short bio to your profile before publishing — tenants need to know who they are dealing with.'));
                router.push(`/profile?returnTo=${encodeURIComponent('/properties')}`);
            } else {
                const errorStr = typeof detail === 'string' ? detail : (detail?.message || t('properties.new.steps.success.publishFailed', undefined, 'Publishing failed. Please try again.'));
                toast.error(errorStr);
            }
        } finally {
            setPublishing(false);
        }
    };

    // ── Step validation ────────────────────────────────────────────────
    const validateStep = (step: number): boolean => {
        switch (step) {
            case 1: {
                const ok = formData.title.trim().length >= 10;
                if (!ok) toast.error(t('properties.new.steps.identity.missingTitle', undefined, 'Please give your listing a title before continuing.'));
                return ok;
            }
            case 2: {
                const ok = !!(formData.address_line1 && formData.city && formData.postal_code);
                if (!ok) toast.error(t('properties.new.steps.location.missingAddress', undefined, 'Please fill in the address, city and postal code.'));
                return ok;
            }
            case 3: {
                const surfaceOk = formData.size_sqm >= 1 && formData.size_sqm <= MAX_SURFACE;
                const ok = formData.bedrooms >= 0 && surfaceOk && !!formData.dpe_rating && formData.dpe_value !== undefined && formData.dpe_value >= 0 && formData.ges_value !== undefined && formData.ges_value >= 0;
                if (ok && formData.size_sqm < 9 * formData.accommodation_capacity)
                    toast.warning(t('properties.new.steps.pricing.decencyWarning'));
                if (!ok) {
                    if (!surfaceOk) {
                        toast.error(t('properties.new.steps.details.missingDetails'));
                    } else if (!formData.dpe_rating) {
                        toast.error(t('properties.new.steps.details.missingDpeRating', undefined, 'Please select a DPE rating.'));
                    } else {
                        toast.error(t('properties.new.steps.details.missingDpeValues', undefined, 'Please enter exact DPE and GES values.'));
                    }
                }
                return ok;
            }
            case 4: {
                const ok = formData.accommodation_capacity > 0;
                if (!ok) toast.error(t('properties.new.steps.capacity.missingCapacity', undefined, 'Please set the accommodation capacity.'));
                if (ok && formData.size_sqm < 9 * formData.accommodation_capacity)
                    toast.warning(t('properties.new.steps.pricing.decencyWarning'));
                return ok;
            }
            case 5: {
                const ok = formData.monthly_rent > 0;
                if (!ok) toast.error(t('properties.new.steps.pricing.missingRent', undefined, 'Please enter the monthly rent.'));
                if (formData.complement_de_loyer && formData.complement_de_loyer > 0 && !formData.complement_de_loyer_justification?.trim()) {
                    toast.error(t('properties.new.steps.pricing.missingJustification', undefined, 'A written justification is required for rent supplements.'));
                    return false;
                }
                if (ok && formData.deposit !== undefined) {
                    if (formData.deposit > maxDeposit(formData))
                        toast.warning(t(formData.furnished
                            ? 'properties.new.steps.pricing.depositWarningFurnished'
                            : 'properties.new.steps.pricing.depositWarningUnfurnished'));
                }
                return ok;
            }
            case 7: {
                const ok = !!(descriptionEn.trim() || descriptionFr.trim());
                if (!ok) toast.error(t('properties.new.steps.narrative.missingDescription', undefined, 'Please write or generate a description.'));
                return ok;
            }
            default: return true;
        }
    };

    const nextStep = async () => {
        if (!validateStep(currentStep)) return;
        const address = [formData.address_line1, formData.city, formData.postal_code].join('|');
        if (currentStep === 2 && lookedUp.current !== address) await handleEnrichLocation();
        if (currentStep === 3 && formData.room_details.length !== formData.bedrooms) {
            updateFormData({
                room_details: Array(formData.bedrooms).fill({}).map((_, i) =>
                    formData.room_details[i] || { surface: 0, capacity: 1, description: '', bedding: '', custom_amenities: [] }
                ),
            });
        }
        setCurrentStep((s) => s + 1);
    };

    const prevStep = () => setCurrentStep((s) => Math.max(1, s - 1));

    // ── Step labels for the progress bar ──────────────────────────────
    const STEP_KEYS = ['identity', 'location', 'specs', 'capacity', 'pricing', 'features', 'narrative', 'review'] as const;

    // ── Render ─────────────────────────────────────────────────────────
    return (
        <ProtectedRoute>
            <PremiumLayout withNavbar={true}>
                <div className="absolute inset-0 bg-[url('/grid.svg')] bg-center [mask-image:linear-gradient(180deg,white,rgba(255,255,255,0))] opacity-10 pointer-events-none" />

                <div className="max-w-5xl mx-auto px-6 lg:px-12 py-20 relative z-10">
                    {/* Header */}
                    <div className="flex items-center justify-between mb-16">
                        <div className="space-y-4">
                            <h1 className="text-5xl font-black tracking-tighter uppercase text-zinc-900 leading-none">
                                {t('properties.new.title')}
                            </h1>
                            {currentStep < 9 && (
                                <p className="text-zinc-500 font-medium tracking-tight">
                                    {t('properties.new.stepStatus', {
                                        current: currentStep,
                                        status: t(`properties.new.wizard.${STEP_KEYS[currentStep - 1]}`),
                                    })}
                                </p>
                            )}
                        </div>
                        <button
                            onClick={() => router.push('/properties')}
                            aria-label={t('properties.new.leave')}
                            className="w-12 h-12 rounded-2xl bg-zinc-100 flex items-center justify-center hover:scale-110 transition-transform"
                        >
                            {t('properties.new.exit')}
                        </button>
                    </div>

                    {/* Progress bar */}
                    {currentStep < 9 && (
                        <div className="mb-20">
                            <div className="flex justify-between mb-4 px-2">
                                {STEP_KEYS.map((key, idx) => (
                                    <div
                                        key={key}
                                        className={`text-xs font-black uppercase tracking-widest transition-colors ${
                                            currentStep === idx + 1 ? 'text-zinc-900' : 'text-zinc-300'
                                        }`}
                                    >
                                        <span className="hidden sm:inline">{t(`properties.new.wizard.${key}`)}</span>
                                        <span className="sm:hidden">{idx + 1}</span>
                                    </div>
                                ))}
                            </div>
                            <div className="h-1.5 w-full bg-zinc-100 rounded-full overflow-hidden">
                                <motion.div
                                    initial={{ width: 0 }}
                                    animate={{ width: `${(currentStep / 8) * 100}%` }}
                                    className="h-full bg-zinc-900 shadow-[0_0_20px_rgba(0,0,0,0.1)]"
                                />
                            </div>
                        </div>
                    )}

                    {/* Step content */}
                    <div className="flex justify-center">
                        <div className="w-full max-w-2xl">
                            <AnimatePresence mode="wait">
                                <motion.div
                                    key={currentStep}
                                    initial={reduceMotion ? false : { opacity: 0, x: 20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: -20 }}
                                    transition={{ duration: reduceMotion ? 0 : 0.4, ease: 'circOut' }}
                                    className="space-y-12"
                                >
                                    {currentStep === 1 && (
                                        <Step1Identity formData={formData} updateFormData={updateFormData} t={t} bioMissing={!!user && !user.bio?.trim()} />
                                    )}
                                    {currentStep === 2 && (
                                        <Step2Location formData={formData} updateFormData={updateFormData} t={t} enriching={enriching} onEnrich={handleEnrichLocation} onAddressSelect={handleAddressSelect} />
                                    )}
                                    {currentStep === 3 && (
                                        <Step3Details formData={formData} updateFormData={updateFormData} t={t} />
                                    )}
                                    {currentStep === 4 && (
                                        <Step4Layout formData={formData} updateFormData={updateFormData} t={t} roomAmenityInputs={roomAmenityInputs} setRoomAmenityInputs={setRoomAmenityInputs} />
                                    )}
                                    {currentStep === 5 && (
                                        <Step5Pricing formData={formData} updateFormData={updateFormData} t={t} showRentControl={showRentControl} setShowRentControl={setShowRentControl} />
                                    )}
                                    {currentStep === 6 && (
                                        <Step6Amenities formData={formData} updateFormData={updateFormData} t={t} roomAmenityInputs={roomAmenityInputs} setRoomAmenityInputs={setRoomAmenityInputs} />
                                    )}
                                    {currentStep === 7 && (
                                        <Step7Description
                                            t={t}
                                            descriptionEn={descriptionEn}
                                            setDescriptionEn={setDescriptionEn}
                                            descriptionFr={descriptionFr}
                                            setDescriptionFr={setDescriptionFr}
                                            descLanguage={descLanguage}
                                            setDescLanguage={setDescLanguage}
                                            generatingAi={generatingAi}
                                            onAiSuggest={handleAiSuggest}
                                        />
                                    )}
                                    {currentStep === 8 && (
                                        <Step8Review formData={formData} t={t} declared={declared} setDeclared={setDeclared} loading={loading} onSubmit={handleSubmit} onBack={prevStep} />
                                    )}
                                    {currentStep === 9 && (
                                        <Step9Success formData={formData} t={t} language={language} propertyId={propertyId} mediaSession={mediaSession} publishing={publishing} onPublish={handlePublish} onReturn={() => router.push('/properties')} onBack={prevStep} />
                                    )}
                                </motion.div>
                            </AnimatePresence>

                            {/* Nav buttons */}
                            {currentStep < 8 && (
                                <div className="mt-20 flex gap-6">
                                    {currentStep > 1 && (
                                        <button
                                            onClick={prevStep}
                                            className="px-12 py-6 bg-zinc-100 text-zinc-500 rounded-[2rem] text-xs font-black uppercase tracking-[0.4em] hover:bg-zinc-200 transition-all"
                                        >
                                            {t('properties.new.navigation.back')}
                                        </button>
                                    )}
                                    <button
                                        onClick={nextStep}
                                        disabled={enriching}
                                        className="flex-1 py-6 bg-zinc-900 text-white rounded-[2rem] text-xs font-black uppercase tracking-[0.4em] shadow-2xl hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100"
                                    >
                                        {enriching ? t('common.loading', undefined, 'Loading...') : t('properties.new.navigation.next')}
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </PremiumLayout>
        </ProtectedRoute>
    );
}

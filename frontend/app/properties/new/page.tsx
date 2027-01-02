'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import ProtectedRoute from '@/components/ProtectedRoute';
import PremiumLayout from '@/components/PremiumLayout';
import { keepEnergyCertificate } from '@/components/EnergyLookup';
import { bioIsValid } from '@/components/profile/BioField';
import { ownerProblem } from '@/components/property/OwnerQuestion';
import { listingPhotos, type ListingPhoto } from '@/components/property/PhotoManager';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { StepBar } from '@/components/ui/StepBar';
import { advertProblem } from '@/lib/agencyFees';
import { apiClient } from '@/lib/api';
import { apiErrorMessage } from '@/lib/apiError';
import { maxDeposit } from '@/lib/deposit';
import { localeOf } from '@/lib/format';
import { useLanguage } from '@/lib/LanguageContext';
import { isAgencyAccount } from '@/lib/roles';
import { useToast } from '@/lib/ToastContext';
import { useAuth } from '@/lib/useAuth';
import { useListingDraft } from '@/lib/useListingDraft';
import { usePublishListing } from '@/lib/usePublishListing';
import HomeStep from './steps/HomeStep';
import PhotosStep, { roomsWithoutPhoto } from './steps/PhotosStep';
import PublishStep from './steps/PublishStep';
import RentStep from './steps/RentStep';
import { EMPTY, fromServer, MAX_SURFACE, roomsFor, toServer, type MediaSession, type PropertyFormData } from './steps/types';

const STEPS = ['home', 'rent', 'photos', 'publish'] as const;
const link = 'min-h-11 text-left text-sm font-semibold text-gold-text underline underline-offset-4 hover:text-zinc-950';

export default function NewPropertyPage() {
    return <Suspense><ProtectedRoute><PremiumLayout withNavbar><NewListing /></PremiumLayout></ProtectedRoute></Suspense>;
}

/** A listing in four short screens. It is saved as a draft after the second. */
function NewListing() {
    const router = useRouter();
    // An id and nothing else: anyone can write a link, and this becomes part of a signed-in request.
    const draftId = /^[\w-]+$/.exec(useSearchParams().get('draft') ?? '')?.[0];
    const { user, checkAuth } = useAuth();
    const { t, language } = useLanguage();
    const toast = useToast();
    const publishListing = usePublishListing();

    const [step, setStep] = useState(1);
    const [formData, setFormData] = useState<PropertyFormData>(EMPTY);
    const [propertyId, setPropertyId] = useState<string | null>(null);
    const [session, setSession] = useState<MediaSession | null>(null);
    const [photos, setPhotos] = useState<ListingPhoto[]>([]);
    const [bio, setBio] = useState('');
    const [declared, setDeclared] = useState(false);
    const [busy, setBusy] = useState(false);
    const [checked, setChecked] = useState(false); // "publish" was pressed: say what is missing
    const [finished, setFinished] = useState(false);
    const update = useCallback((change: Partial<PropertyFormData>) => setFormData((prev) => ({ ...prev, ...change })), []);

    // Braces: newer browsers return a promise here, which React would call as a cleanup.
    useEffect(() => { window.scrollTo(0, 0); }, [step]);

    const keptId = useRef<string | null>(null);
    const { resumed, startOver } = useListingDraft(
        user?.id,
        finished ? null : { step, formData, propertyId, session },
        (saved) => {
            keptId.current = saved.propertyId;
            setStep(saved.step);
            setFormData(saved.formData);
            setPropertyId(saved.propertyId);
            setSession(saved.session);
        },
    );

    // A draft saved earlier, perhaps on another device.
    const signedIn = !!user;
    useEffect(() => {
        if (!signedIn || !draftId || keptId.current === draftId) return;
        (async () => {
            try {
                const { data: home } = await apiClient.client.get(`/properties/${draftId}`);
                const { data } = await apiClient.client.post(`/properties/${draftId}/media-session`);
                const loaded = fromServer(home);
                setFormData({ ...loaded, room_details: roomsFor(loaded) });
                setPropertyId(draftId);
                setSession(data);
                setPhotos(listingPhotos(home.photos));
                setStep(listingPhotos(home.photos).length ? 4 : 3);
            } catch (error) {
                toast.error(apiErrorMessage(error, t, t('properties.new.draftFailed')));
            }
        })();
        // eslint-disable-next-line react-hooks/exhaustive-deps -- once per draft
    }, [signedIn, draftId]);

    // After a refresh, the photos already sent.
    useEffect(() => {
        if (propertyId) apiClient.client.get(`/properties/${propertyId}`).then(({ data }) => setPhotos(listingPhotos(data.photos)), () => {});
    }, [propertyId]);

    const kind = formData.is_colocation ? 'shared' : `${formData.property_type}${formData.furnished ? 'Furnished' : ''}`;
    const title = formData.title ?? t('properties.new.titleIdea', {
        home: t(`properties.new.titleKinds.${kind}`), size: formData.size_sqm.toLocaleString(localeOf(language)), city: formData.city,
    });

    /** What stops this screen, as a translation key. */
    const problem = (): string | false | null => {
        if (step === 1) {
            if (!(formData.address_line1 && formData.city && formData.postal_code)) return 'properties.new.steps.location.missingAddress';
            if (!(formData.size_sqm >= 1 && formData.size_sqm <= MAX_SURFACE)) return 'properties.new.steps.details.missingDetails';
            if (formData.furnished === undefined) return 'properties.new.missingFurnished';
            return !isAgencyAccount(user) && ownerProblem(formData.owner);
        }
        if (step !== 2) return null;
        const home = { ...formData, furnished: !!formData.furnished, charges_included: !!formData.charges_included };
        if (!(formData.monthly_rent > 0)) return 'properties.new.steps.pricing.missingRent';
        if (formData.charges_included === undefined) return 'properties.new.missingCharges';
        if ((formData.deposit ?? 0) > maxDeposit(home))
            return `properties.new.steps.pricing.depositWarning${formData.furnished ? 'Furnished' : 'Unfurnished'}`;
        if (formData.complement_de_loyer && !formData.complement_de_loyer_justification?.trim()) return 'properties.new.steps.pricing.missingJustification';
        return isAgencyAccount(user) && (advertProblem(formData, home) || null);
    };

    /** Transport and shops nearby, for the listing page. Nothing to wait for if the map service is silent. */
    const lookedUp = useRef('');
    const lookAround = async () => {
        const { address_line1: address, city, postal_code, country } = formData;
        const place = [address, city, postal_code].join('|');
        if (lookedUp.current === place) return;
        try {
            const { data } = await apiClient.client.post('/location/enrich', { address, city, postal_code, country });
            lookedUp.current = place;
            update({ latitude: data.latitude, longitude: data.longitude, public_transport: data.public_transport ?? [], nearby_landmarks: data.nearby_landmarks ?? [] });
            if (!data.latitude) toast.warning(t('properties.new.steps.geolocation.enrichNoCoords'));
        } catch {
            toast.warning(t('properties.new.steps.geolocation.enrichNoCoords'));
        }
    };

    const save = async (): Promise<string> => {
        const long = title.trim().length >= 10; // the server's minimum; a shorter one waits to be finished
        const payload = { ...toServer(formData), title: long ? title.trim() : undefined, description: formData.description.trim() };
        if (!propertyId) {
            const { data } = await apiClient.client.post('/properties', payload);
            setPropertyId(data.id);
            return data.id;
        }
        await apiClient.client.put(`/properties/${propertyId}`, payload);
        await keepEnergyCertificate(propertyId, formData.dpe_number);
        return propertyId;
    };

    const attempt = async (action: () => Promise<void>) => {
        setBusy(true);
        try {
            await action();
        } catch (error) {
            toast.error(apiErrorMessage(error, t, t('property.create.errors.createFailed')));
        } finally {
            setBusy(false);
        }
    };

    const next = () => attempt(async () => {
        const stop = problem();
        if (stop) {
            toast.error(t(stop));
            return;
        }
        if (step === 1) {
            await lookAround();
            update({ room_details: roomsFor(formData) });
        }
        if (step === 2) {
            const id = await save();
            if (!session || new Date(session.expires_at) < new Date())
                setSession((await apiClient.client.post(`/properties/${id}/media-session`)).data);
        }
        setStep(step + 1);
    });

    const needsBio = !!user && !user.bio?.trim();
    const missing = [
        (photos.length === 0 || roomsWithoutPhoto(formData.room_details, photos).length > 0) && { key: 'photos', where: null },
        (title.trim().length < 10 || !formData.description.trim()) && { key: 'text', where: 'ad-text' },
        (!formData.dpe_rating || formData.dpe_value === undefined || formData.ges_value === undefined) && { key: 'energy', where: 'energy' },
        needsBio && !bioIsValid(bio) && { key: 'bio', where: 'presentation' },
        !declared && { key: 'declaration', where: 'declarations' },
    ].filter((item) => !!item);

    const saveAnd = (go: (id: string) => void) => attempt(async () => {
        if (needsBio && bioIsValid(bio)) {
            await apiClient.client.patch('/auth/me', { bio: bio.trim() }).catch((error) => {
                toast.error(t('property.request.bioRefused'));
                throw error;
            });
            await checkAuth();
        }
        go(await save());
    });
    const leaveFor = (path: (id: string) => string) => saveAnd((id) => { setFinished(true); router.push(path(id)); });

    const publish = () => {
        setChecked(true);
        if (missing.length) return;
        if (!user?.identity_verified) return leaveFor(() => '/verification');
        return saveAnd(async (id) => {
            if (!(await publishListing(id))) return;
            setFinished(true);
            router.push(`/properties/${id}`);
        });
    };

    return (
        <main className="mx-auto max-w-2xl px-5 pb-16 pt-8 sm:px-8">
            <PageHeader title={t('properties.new.title')} subtitle={t(`properties.new.intro.${STEPS[step - 1]}`)} />
            <div className="mt-6">
                <StepBar
                    label={t('properties.new.stepsLabel')}
                    steps={STEPS.map((name, i) => ({ label: t(`properties.new.wizard.${name}`), state: i + 1 < step ? 'done' : i + 1 === step ? 'now' : 'later' }))}
                />
            </div>
            {resumed && (
                <p role="status" className="mt-6 text-[15px] text-zinc-600">
                    {t('properties.new.resumed')}{' '}
                    <button type="button" onClick={startOver} className={link}>{t('properties.new.startOver')}</button>
                </p>
            )}

            <div className="mt-8">
                {step === 1 && <HomeStep formData={formData} updateFormData={update} homeId={propertyId} byAgency={isAgencyAccount(user)} />}
                {step === 2 && <RentStep formData={formData} updateFormData={update} />}
                {step === 3 && propertyId && session && (
                    <PhotosStep propertyId={propertyId} session={session} rooms={formData.room_details} photos={photos} onPhotos={setPhotos} />
                )}
                {step === 4 && (
                    <PublishStep
                        formData={formData} updateFormData={update} title={title} bio={needsBio ? bio : null} onBio={setBio}
                        declared={declared} onDeclared={setDeclared}
                    />
                )}
            </div>

            {step === 4 && checked && missing.length > 0 && (
                <Card tone="wash" role="alert" className="mt-8 !p-5">
                    <h2 className="text-xl text-zinc-950">{t('properties.new.stillMissing')}</h2>
                    <ul className="mt-2 list-disc pl-5">
                        {missing.map(({ key, where }) => (
                            <li key={key}>
                                <button type="button" className={link} onClick={() => (where ? document.getElementById(where)?.scrollIntoView({ block: 'start' }) : setStep(3))}>
                                    {t(`properties.new.missing.${key}`)}
                                </button>
                            </li>
                        ))}
                    </ul>
                </Card>
            )}

            <div className="mt-10 flex gap-3">
                {step > 1 && <Button variant="secondary" disabled={busy} onClick={() => setStep(step - 1)}>{t('properties.new.navigation.back')}</Button>}
                <Button className="flex-1" disabled={busy} onClick={step < 4 ? next : publish}>
                    {t(busy ? 'common.loading' : step < 4 ? 'properties.new.navigation.next' : user?.identity_verified ? 'property.actions.publishNow' : 'properties.new.checkIdentity')}
                </Button>
            </div>
            {step === 4 && !user?.identity_verified && <p className="mt-3 text-sm text-zinc-600">{t('properties.new.identityWhy')}</p>}
            {propertyId && (
                <div className="mt-6 flex flex-wrap gap-x-6 gap-y-1">
                    {step === 4 && <button type="button" disabled={busy} className={link} onClick={() => leaveFor((id) => `/properties/${id}`)}>{t('properties.new.preview')}</button>}
                    {step === 4 && <button type="button" disabled={busy} className={link} onClick={() => leaveFor((id) => `/properties/${id}/edit`)}>{t('properties.new.moreDetails')}</button>}
                    <button type="button" disabled={busy} className={link} onClick={() => leaveFor(() => '/properties')}>{t('properties.new.later')}</button>
                </div>
            )}
        </main>
    );
}

import { useState } from 'react';
import { apiClient } from './api';
import { apiErrorMessage } from './apiError';
import { useLanguage } from './LanguageContext';
import { useToast } from './ToastContext';

/** What a description is written from. The text is public: no street, and no rent, which may change. */
interface HomeFacts {
    property_type: string;
    city: string;
    size_sqm: number;
    bedrooms: number;
    bathrooms?: number;
    furnished: boolean;
    amenities?: string[];
    custom_amenities?: string[];
    public_transport: string[];
    nearby_landmarks: string[];
}

/** Ask for a first draft. `draft` resolves to the text, or to null when the landlord's own is to stay. */
export function useDescriptionDraft() {
    const { t } = useLanguage();
    const toast = useToast();
    const [drafting, setDrafting] = useState(false);

    const draft = async (home: HomeFacts, language: 'en' | 'fr', current: string): Promise<string | null> => {
        if (current.trim() && !confirm(t('properties.new.steps.narrative.replaceConfirm'))) return null;
        setDrafting(true);
        try {
            const { data } = await apiClient.client.post('/properties/generate-description', {
                property_type: home.property_type,
                city: home.city,
                size_sqm: home.size_sqm || null,
                bedrooms: home.bedrooms,
                bathrooms: home.bathrooms,
                furnished: home.furnished,
                amenities: home.amenities,
                custom_amenities: home.custom_amenities,
                public_transport: home.public_transport,
                nearby_landmarks: home.nearby_landmarks,
                language,
            });
            toast.success(t('properties.new.steps.narrative.aiSuggestSuccess'));
            return data.description;
        } catch (error) {
            toast.error(apiErrorMessage(error, t, t('properties.new.steps.narrative.aiSuggestFailed')));
            return null;
        } finally {
            setDrafting(false);
        }
    };
    return { draft, drafting };
}

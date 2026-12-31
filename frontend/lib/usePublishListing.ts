import { useRouter } from 'next/navigation';
import { apiClient } from './api';
import { useLanguage } from './LanguageContext';
import { useToast } from './ToastContext';

/** The server's own sentence, in the reader's language, when it sends one. */
export function serverSentence(detail: any, language: string): string | undefined {
    return detail?.[language === 'fr' ? 'fr' : 'en'];
}

/** Publish a listing and explain a refusal. Resolves to true once it is online. */
export function usePublishListing() {
    const router = useRouter();
    const toast = useToast();
    const { t, language } = useLanguage();

    const publish = async (id: string, acknowledged = false): Promise<boolean> => {
        try {
            await apiClient.client.post(`/properties/${id}/publish`, { acknowledge_dpe_warning: acknowledged });
            toast.success(t('properties.new.steps.success.published'));
            return true;
        } catch (error: any) {
            const detail = error.response?.data?.detail;
            if (detail?.code === 'dpe_acknowledgment_required' && !acknowledged) {
                const warnings = (detail.warnings ?? []).map((w: any) => serverSentence(w, language)).filter(Boolean);
                return confirm([...warnings, t('properties.dpeAcknowledgePrompt')].join('\n\n')) ? publish(id, true) : false;
            }
            if (detail === 'landlord_bio_required') {
                toast.error(t('bio.landlordRequired'));
                router.push(`/profile?returnTo=${encodeURIComponent('/properties')}`);
            } else if (detail === 'landlord_identity_required') {
                toast.error(t('properties.preview.identity'));
                router.push('/verification');
            } else if (detail === 'no_room_free') {
                toast.error(t('properties.noRoomFree'));
                router.push(`/properties/${id}/edit`);
            } else if (/^Missing media|at least 1 photo/.test(detail)) {
                toast.error(t('properties.new.steps.success.mediaRequired'));
            } else if (/^agency_/.test(detail)) {
                toast.error(t(`agency.errors.${detail}`));
                router.push(/fees|charges/.test(detail) ? `/properties/${id}/edit` : '/verification');
            } else if (detail === 'listing_taken_down_after_report') {
                toast.error(t('properties.takenDown'));
            } else {
                toast.error(serverSentence(detail, language)
                    || (typeof detail === 'string' && detail)
                    || t('properties.new.steps.success.publishFailed'));
            }
            return false;
        }
    };
    return publish;
}

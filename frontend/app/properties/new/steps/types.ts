import type { ChargesMode, FeeZone } from '@/lib/agencyFees';

export type PropertyFormData = {
    title: string;
    property_type: string;
    description: string;
    address_line1: string;
    address_line2: string;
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
    is_colocation: boolean;
    accommodation_capacity: number;
    rooms_count: number;
    living_room_type?: 'Private' | 'Common' | 'None';
    kitchen_type?: 'Private' | 'Municipality' | 'None';
    room_details: Array<{
        surface: number;
        surface_sqm?: number;
        size_sqm?: number;
        capacity: number;
        description: string;
        bedding: string;
        custom_amenities: string[];
        status?: 'available' | 'occupied';
        available_from?: string;
        monthly_rent?: number;
    }>;
    dpe_number?: string;  // looked up in the public register
    dpe_rating: string;
    ges_rating: string;
    dpe_value: number | undefined;
    ges_value: number | undefined;
    surface_type: string;
    construction_year?: number;
    monthly_rent: number;
    deposit?: number;
    charges?: number;
    charges_included: boolean;
    charges_description?: string;
    available_from?: string;
    lease_duration_months?: number;
    caf_eligible: boolean;
    guarantor_required: boolean;
    accepted_guarantor_types: string[];
    accepted_tenant_types: string[];
    guarantor_income_multiple?: number;
    loyer_reference?: number;
    loyer_reference_majore?: number;
    complement_de_loyer?: number;
    complement_de_loyer_justification?: string;
    natural_risks_compliant: boolean;
    agency_fee_zone?: FeeZone;
    agency_fee?: number;
    agency_inventory_fee?: number;
    charges_mode?: ChargesMode;
    amenities: string[];
    custom_amenities: string[];
    public_transport: string[];
    nearby_landmarks: string[];
};

/** Must equal the server's limit (backend/app/models/property_schemas.py). */
export const MAX_SURFACE = 1000;
export const PROPERTY_TYPES = ['apartment', 'house', 'studio', 'room'] as const;
export const STANDARD_AMENITIES = [
    'elevator', 'balcony', 'parking', 'garden', 'terrace',
    'cellar', 'pool', 'gym', 'security',
] as const;

export type TFn = (key: string, params?: Record<string, string | number>, fallback?: string) => string;

export interface DpeWarning {
    code: string;
    severity: string;
    en: string;
    fr: string;
}

import type { HomeOwner } from '@/components/property/OwnerQuestion';
import type { ChargesMode, FeeZone } from '@/lib/agencyFees';

export interface RoomDetails {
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
}

/** What this form asks. The rest of a listing is added on its edit page, and never sent from here. */
export interface PropertyFormData {
    title?: string; // until the landlord writes one, a title made from the answers
    owner?: HomeOwner; // asked again only if the server doesn't know; never cleared from here
    property_type: string;
    address_line1: string;
    city: string;
    postal_code: string;
    country: string;
    latitude?: number;
    longitude?: number;
    public_transport: string[];
    nearby_landmarks: string[];
    size_sqm: number;
    bedrooms: number;
    furnished?: boolean; // no answer yet
    is_colocation: boolean;
    room_details: RoomDetails[];
    monthly_rent: number;
    charges?: number;
    charges_included?: boolean; // no answer yet
    deposit?: number;
    deposit_due?: 'signing' | 'keys';
    available_from?: string;
    loyer_reference?: number;
    loyer_reference_majore?: number;
    complement_de_loyer?: number;
    complement_de_loyer_justification?: string;
    agency_fee_zone?: FeeZone;
    agency_fee?: number;
    agency_inventory_fee?: number;
    charges_mode?: ChargesMode;
    dpe_number?: string; // looked up in the public register
    dpe_rating: string;
    dpe_value?: number;
    ges_rating: string;
    ges_value?: number;
    natural_risks_compliant: boolean;
    description: string;
}

export interface StepProps {
    formData: PropertyFormData;
    updateFormData: (change: Partial<PropertyFormData>) => void;
}

export interface MediaSession {
    verification_code: string;
    expires_at: string;
}

/** Must equal the server's limit (backend/app/models/property_schemas.py). */
export const MAX_SURFACE = 1000;
export const PROPERTY_TYPES = ['studio', 'apartment', 'house', 'room'] as const;

export const EMPTY: PropertyFormData = {
    property_type: 'apartment', address_line1: '', city: '', postal_code: '', country: 'France',
    public_transport: [], nearby_landmarks: [], size_sqm: 0, bedrooms: 1, is_colocation: false, room_details: [],
    monthly_rent: 0, dpe_rating: '', ges_rating: '', natural_risks_compliant: false, description: '',
};

const OPTIONAL = [
    'title', 'latitude', 'longitude', 'furnished', 'charges_included', 'charges', 'deposit', 'deposit_due', 'available_from', 'loyer_reference', 'loyer_reference_majore',
    'complement_de_loyer', 'complement_de_loyer_justification', 'agency_fee_zone', 'agency_fee', 'agency_inventory_fee', 'charges_mode',
    'dpe_value', 'ges_value',
] as const;

/** A saved draft, opened again. The server sends amounts as text ("540.00"). */
export function fromServer(home: Record<string, unknown>): PropertyFormData {
    const known = [...Object.keys(EMPTY), ...OPTIONAL].filter((key) => home[key] !== null && home[key] !== undefined);
    const read = (key: string) => {
        const value = home[key];
        const amount = typeof value === 'string' && /^(size_sqm|monthly_rent|charges|deposit|latitude|longitude|loyer_.*|complement_de_loyer|agency_.*fee)$/.test(key);
        return amount ? Number(value) : value;
    };
    return { ...EMPTY, ...Object.fromEntries(known.map((key) => [key, read(key)])) };
}

/** Ready to send. An emptied answer is sent as null, or the server would keep the old one. */
export function toServer(home: PropertyFormData) {
    const { dpe_number: _number, ...fields } = home;
    const cleared = Object.fromEntries(OPTIONAL.map((key) => [key, home[key] ?? null]));
    return { ...fields, ...cleared, dpe_rating: home.dpe_rating || null, ges_rating: home.ges_rating || null };
}

/** One record for each bedroom: the photos and the capture page go by it. */
export function roomsFor(home: PropertyFormData): RoomDetails[] {
    return Array.from({ length: home.bedrooms }, (_, i) =>
        home.room_details[i] ?? { surface: 0, capacity: 1, description: '', bedding: '', custom_amenities: [] });
}

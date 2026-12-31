// Pure display helpers for listing cards. Shared by landing + search.

export interface ListingSummary {
    id: string;
    title: string;
    description?: string | null;
    city: string;
    postal_code?: string | null;
    monthly_rent: number;
    charges?: number | null;
    charges_included?: boolean;
    bedrooms: number;
    rooms_count?: number | null;
    property_type: string;
    furnished: boolean;
    /** Decree categories the owner marked missing or not working; not listed as furnished while non-empty. */
    furnished_missing?: string[];
    size_sqm?: number | null;
    photos?: { url: string }[] | null;
    amenities?: string[] | null;
    available_from?: string | null;
    dpe_rating?: string | null;
    ownership_verified?: boolean;
    is_saved?: boolean;
    landlord_first_name?: string | null;
    landlord_identity_verified?: boolean;
    // WP2 — authoritative colocation signal + derived per-room pricing/availability.
    is_colocation?: boolean;
    colocation_summary?: {
        total_rooms: number;
        available_rooms: number;
        min_room_rent: number | null;
    } | null;
}

// 'Studio' / 'T2' / 'Colocation' are language-neutral tokens; returns null when
// only a translated type name (apartment/house) applies — caller falls back to t().
export function getTypology(p: ListingSummary): string | null {
    if (p.is_colocation) return 'Colocation';
    const propType = p.property_type?.toLowerCase();
    if (propType === 'studio') return 'Studio';
    if (propType === 'room' || propType === 'colocation' || propType === 'chambre') return 'Colocation';
    if (p.amenities?.some(a => a.toLowerCase().includes('colocation') || a.toLowerCase().includes('coloc'))) return 'Colocation';
    if (p.title?.toLowerCase().includes('colocation') || p.title?.toLowerCase().includes('coloc')) return 'Colocation';
    if (p.rooms_count && p.rooms_count >= 1) {
        return p.rooms_count >= 6 ? 'T6+' : `T${p.rooms_count}`;
    }
    return null;
}

export function getDisplayPrice(p: Pick<ListingSummary, 'monthly_rent' | 'charges' | 'charges_included'>): { amount: number; suffix: 'cc' | 'hc' } {
    const rent = Number(p.monthly_rent) || 0;
    if (p.charges_included) return { amount: rent, suffix: 'cc' };
    const charges = Number(p.charges) || 0;
    if (charges > 0) return { amount: rent + charges, suffix: 'cc' };
    return { amount: rent, suffix: 'hc' };
}

/** "Paris 11e": an advert names the arrondissement, not only the city (arrêté du 10 janvier 2017, art. 4). */
export function cityWithDistrict(city: string, postalCode?: string | null): string {
    const digits = { paris: /^75[01](\d\d)$/, lyon: /^6900(\d)$/, marseille: /^130(\d\d)$/ }[city.trim().toLowerCase()];
    const number = Number(digits?.exec(postalCode ?? '')?.[1]);
    return number ? `${city} ${number}${number === 1 ? 'er' : 'e'}` : city;
}

// Per-room "À partir de" pricing — null unless the listing is a colocation with
// at least one room's rent captured (rooms without rent set don't count toward
// the minimum, but still count toward availableRooms/totalRooms).
export function getColocationPricing(p: ListingSummary): { fromPrice: number; availableRooms: number; totalRooms: number } | null {
    if (!p.is_colocation || !p.colocation_summary) return null;
    const { min_room_rent, available_rooms, total_rooms } = p.colocation_summary;
    if (min_room_rent == null) return null;
    return { fromPrice: min_room_rent, availableRooms: available_rooms, totalRooms: total_rooms };
}

export function getDescriptionPreview(description?: string | null, maxLength = 160): string | null {
    if (!description) return null;
    const cleaned = description
        .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, '')
        .replace(/\s+/g, ' ')
        .trim();
    if (!cleaned) return null;
    if (cleaned.length <= maxLength) return cleaned;
    const cut = cleaned.slice(0, maxLength);
    const lastSpace = cut.lastIndexOf(' ');
    return (lastSpace > 80 ? cut.slice(0, lastSpace) : cut).trimEnd() + '…';
}

/** The day the home is free. Let by the room, that is when its first free room is. */
export function availableFrom(p: { available_from?: string | null; is_colocation?: boolean | null; room_details?: unknown }): string | null {
    if (p.available_from || !p.is_colocation || !Array.isArray(p.room_details)) return p.available_from ?? null;
    const free = p.room_details.filter((room) => room?.status !== 'occupied').map((room) => room?.available_from || '');
    return free.sort()[0] || null; // a free room without a date is free now
}

export function getAvailability(availableFrom?: string | null): { immediate: boolean; date: Date | null } {
    if (!availableFrom) return { immediate: true, date: null };
    const date = new Date(`${availableFrom}T00:00:00`);
    if (Number.isNaN(date.getTime()) || date <= new Date()) return { immediate: true, date: null };
    return { immediate: false, date };
}

// One differentiator max, by priority. Returns an i18n key.
const DIFFERENTIATOR_PRIORITY: Array<[RegExp, string]> = [
    [/salle de bain priv|private bath/i, 'listing.diff.privateBathroom'],
    [/balcon|balcony/i, 'listing.diff.balcony'],
    [/terrasse|terrace/i, 'listing.diff.terrace'],
    [/parking|garage/i, 'listing.diff.parking'],
    [/ascenseur|elevator|lift/i, 'listing.diff.elevator'],
];

export function getDifferentiatorKey(amenities?: string[] | null): string | null {
    if (!amenities?.length) return null;
    for (const [pattern, key] of DIFFERENTIATOR_PRIORITY) {
        if (amenities.some(a => pattern.test(a))) return key;
    }
    return null;
}

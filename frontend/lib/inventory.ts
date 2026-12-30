import { apiErrorMessage } from '@/lib/apiError';

export const CONDITIONS = ['new', 'good', 'fair', 'poor', 'damaged', 'missing'] as const;
export type Condition = (typeof CONDITIONS)[number];
export const METERS = ['cold_water', 'hot_water', 'electricity', 'gas', 'heat'] as const;
export type Party = 'landlord' | 'tenant';

export interface InventoryLine {
    id: string;
    room: string;
    name: string;
    condition: Condition | null;
    quantity: number | null;
    notes: string;
    photos: string[];
    countable: boolean;
    /** On the way out: what the move-in report said. */
    entry: { condition: Condition; quantity: number | null; notes: string } | null;
}

export interface InventoryDetails {
    visit_date: string | null;
    landlord_address: string;
    representative: string;
    meters: { kind: (typeof METERS)[number]; number: string; reading: string }[];
    no_meters: boolean;
    keys: { what: string; count: number | null }[];
    remarks: string;
    tenant_new_address: string;
    entry_date: string | null;
}

export interface Addition {
    id: string;
    text: string;
    heating: boolean;
    asked_at: string;
    accepted: boolean | null;
    reason: string;
}

export interface InventorySummary {
    id: string;
    type: 'move_in' | 'move_out';
    status: string;
    /** Written and waiting for signatures: the form is closed. */
    ready: boolean;
    signed_parties: Party[];
    completed_at: string | null;
}

export interface Inventory extends InventorySummary {
    lease_id: string;
    version: number;
    your_party: Party;
    address: string;
    names: Record<Party, string | null>;
    details: InventoryDetails;
    entry_details: InventoryDetails | null;
    items: InventoryLine[];
    words: Record<string, { fr: string; en: string }>;
    additions: Addition[];
}

type Translate = (key: string, params?: Record<string, string | number>, fallback?: string) => string;

const CODES = new Set([
    'inventory_not_found', 'inventory_locked', 'inventory_changed', 'inventory_lease_not_signed', 'inventory_not_saved',
    'inventory_identity_needed', 'inventory_signed', 'photo_too_heavy', 'unreadable_photo', 'photo_not_saved', 'too_many_photos',
    'file_unavailable', 'file_missing', 'sign_code_not_sent', 'sign_code_expired', 'sign_code_wrong', 'addition_too_late',
    'too_many_additions', 'addition_answered',
]);

export const errorCode = (err: unknown): string | undefined => {
    const detail = (err as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
    return typeof detail === 'string' ? detail : undefined;
};

export function inventoryError(err: unknown, t: Translate): string {
    const code = errorCode(err);
    return code && CODES.has(code) ? t(`inventory.errors.${code}`) : apiErrorMessage(err, t, t('inventory.errors.generic'));
}

export const inputClass =
    'min-h-11 w-full min-w-0 !rounded-2xl border border-zinc-300 bg-white px-4 py-2.5 text-[15px] text-zinc-950 focus:border-gold focus:outline-none focus-visible:ring-2 focus-visible:ring-gold';

/**
 * The questions of the official lease, in the order the page asks them. Names and
 * choices are those of backend/app/services/lease_terms.py; the choices are the words
 * printed in the lease, so they stay in French there and are translated on screen.
 */
export type Answer = string | number | boolean | string[] | null | undefined;
export type Answers = Record<string, Answer>;

export interface LeaseField {
    name: string;
    /** Another label and hint for the same answer, when an agency gives it for the owner. */
    label?: string;
    kind: 'text' | 'long' | 'number' | 'date' | 'yes' | 'choice';
    choices?: string[];
    /** Choices printed as they are, without a translation. */
    asIs?: boolean;
    optional?: boolean;
    /** Folded away: the lease can stand without it. */
    extra?: boolean;
    when?: (a: Answers) => boolean;
}

const YEAR = new Date().getFullYear();
const QUARTERS = [YEAR - 1, YEAR].flatMap((y) => ['1er', '2e', '3e', '4e'].map((q) => `${q} trimestre ${y}`));
const optional = true;
const byRoom = (a: Answers) => !!a.by_room;

export const LEASE_SECTIONS: { key: string; fields: LeaseField[] }[] = [
    {
        key: 'basics',
        fields: [
            { name: 'lease_type', kind: 'choice', choices: ['meuble', 'etudiant', 'vide'] },
            { name: 'start_date', kind: 'date' },
            { name: 'landlord_kind', kind: 'choice', choices: ['personne_physique', 'sci_familiale', 'personne_morale'] },
            { name: 'owner_name', kind: 'text', when: (a) => !!a.by_agency && a.landlord_kind === 'personne_physique' },
            { name: 'company_name', kind: 'text', when: (a) => a.landlord_kind !== 'personne_physique' },
            { name: 'landlord_address', kind: 'text', when: (a) => !a.by_agency },
            { name: 'landlord_address', label: 'owner_address', kind: 'text', when: (a) => !!a.by_agency },
        ],
    },
    {
        key: 'agency',
        fields: ([
            { name: 'agency_address', kind: 'text' },
            { name: 'owner_fee', kind: 'number' },
            { name: 'owner_inventory_fee', kind: 'number' },
            { name: 'owner_other_fees', kind: 'text', optional },
            { name: 'mandate_held', kind: 'yes' },
        ] as LeaseField[]).map((f) => ({ ...f, when: (a: Answers) => !!a.by_agency })),
    },
    {
        key: 'home',
        fields: [
            { name: 'room', kind: 'choice', when: byRoom },
            { name: 'room_surface', kind: 'number', when: byRoom },
            { name: 'shared_rooms', kind: 'text', when: byRoom },
            { name: 'address_details', kind: 'text', optional },
            { name: 'fiscal_id', kind: 'text' },
            { name: 'building', kind: 'choice', choices: ['collectif', 'individuel'] },
            { name: 'ownership', kind: 'choice', choices: ['copropriete', 'mono'] },
            { name: 'built', kind: 'choice', choices: ['avant 1949', 'de 1949 à 1974', 'de 1975 à 1989', 'de 1989 à 2005', 'depuis 2005'] },
            { name: 'surface', kind: 'number' },
            { name: 'rooms', kind: 'number' },
            { name: 'heating', kind: 'choice', choices: ['individuel', 'collectif'] },
            { name: 'heating_split', kind: 'text', when: (a) => a.heating === 'collectif' },
            { name: 'hot_water', kind: 'choice', choices: ['individuelle', 'collective'] },
            { name: 'hot_water_split', kind: 'text', when: (a) => a.hot_water === 'collective' },
            { name: 'equipment', kind: 'long', optional, extra: true },
            { name: 'other_parts', kind: 'text', optional, extra: true },
            { name: 'private_areas', kind: 'text', optional, extra: true },
            { name: 'shared_areas', kind: 'text', optional, extra: true },
            { name: 'telecoms', kind: 'text', optional, extra: true },
            { name: 'old_wiring', kind: 'yes' },
            { name: 'main_residence_only', kind: 'yes' },
        ],
    },
    {
        key: 'energy',
        fields: [
            { name: 'dpe_class', kind: 'choice', choices: ['A', 'B', 'C', 'D', 'E', 'F', 'G'], asIs: true },
            { name: 'energy_cost', kind: 'text' },
            { name: 'energy_year', kind: 'text' },
        ],
    },
    {
        key: 'money',
        fields: [
            { name: 'rent', kind: 'number' },
            { name: 'charges_mode', kind: 'choice', choices: ['provisions', 'forfait', 'reel'] },
            { name: 'charges', kind: 'number', when: (a) => a.charges_mode !== 'reel' },
            { name: 'deposit', kind: 'number' },
            { name: 'payment_day', kind: 'number' },
            { name: 'payment_in_advance', kind: 'yes' },
            { name: 'payment_place', kind: 'text', optional, extra: true },
            { name: 'rent_review', kind: 'yes', when: (a) => a.dpe_class !== 'F' && a.dpe_class !== 'G' },
            { name: 'irl_quarter', kind: 'choice', choices: QUARTERS, asIs: true, when: (a) => !!a.rent_review && a.dpe_class !== 'F' && a.dpe_class !== 'G' },
            { name: 'previous_rent', kind: 'number', optional },
            { name: 'previous_rent_paid_on', kind: 'date', when: (a) => !!a.previous_rent },
            { name: 'previous_rent_reviewed_on', kind: 'date', optional, when: (a) => !!a.previous_rent },
            { name: 'relocation_cap_applies', kind: 'yes' },
            { name: 'reference_rent_applies', kind: 'yes' },
            { name: 'reference_rent', kind: 'number', when: (a) => !!a.reference_rent_applies },
            { name: 'reference_rent_max', kind: 'number', when: (a) => !!a.reference_rent_applies },
            { name: 'supplement_reason', kind: 'text', optional, when: (a) => !!a.reference_rent_applies },
            { name: 'works_done', kind: 'long', optional },
            { name: 'other_termination_reasons', kind: 'yes' },
        ],
    },
];

/** What the server assumes when nothing is said; shown already chosen. */
export const LEASE_DEFAULTS: Answers = {
    landlord_kind: 'personne_physique', payment_day: 1, payment_in_advance: true, other_termination_reasons: true,
    furnished_items: [],
};

export const FURNISHED_ITEMS = [
    'literie', 'occultation_chambres', 'plaques_cuisson', 'four_ou_micro_ondes', 'refrigerateur_congelateur', 'vaisselle',
    'ustensiles_cuisine', 'table_et_sieges', 'etageres_rangement', 'luminaires', 'materiel_entretien',
];

/** Each diagnostic, and whether this home needs it. */
export const ANNEXES: { kind: string; needed: (a: Answers) => boolean }[] = [
    { kind: 'dpe', needed: () => true },
    { kind: 'erp', needed: () => true },
    { kind: 'plomb', needed: (a) => a.built === 'avant 1949' },
    { kind: 'electricite_gaz', needed: (a) => !!a.old_wiring },
    { kind: 'amiante', needed: () => false },
    { kind: 'reglement', needed: () => false },
    { kind: 'autorisation', needed: () => false },
];

const DEPOSIT_MONTHS: Record<string, number> = { vide: 1, mobilite: 0 };

export const depositCap = (a: Answers) => Math.round(Number(a.rent || 0) * (DEPOSIT_MONTHS[String(a.lease_type)] ?? 2) * 100) / 100;

/** A changed rent or type moves the deposit along when it was at its limit, or now passes it. */
export function withAnswer(before: Answers, name: string, value: Answer): Answers {
    const after = { ...before, [name]: value };
    if (name === 'rent' || name === 'lease_type') {
        const deposit = Number(before.deposit || 0);
        if (deposit === depositCap(before) || deposit > depositCap(after)) after.deposit = depositCap(after);
    }
    // The listing gives one price with the charges in it: their share gives the rent.
    const total = Number(before.listed_total || 0);
    if (name === 'charges' && Number(value) > 0 && Number(value) < total) {
        return withAnswer(after, 'rent', Math.round((total - Number(value)) * 100) / 100);
    }
    return after;
}

/** Another room: its own area, price and date take the place of the last one's. */
export function withRoom(before: Answers, room: Answers): Answers {
    const after = { ...before, rent: undefined, room_surface: undefined, ...room };
    return room.listed_total ? withAnswer(after, 'charges', before.charges) : after;
}

/** Fills in what is still empty, and leaves what the landlord or the listing said. */
export function withFound(before: Answers, found: Answers): Answers {
    const missing = Object.entries(found).filter(([name]) => before[name] === undefined || before[name] === null || before[name] === '');
    return { ...before, ...Object.fromEntries(missing) };
}

/** Only the questions that apply, without the empty ones: the server knows what to say of those. */
export function toSend(a: Answers): Answers {
    const asked = LEASE_SECTIONS.flatMap((s) => s.fields).filter((f) => !f.when || f.when(a));
    const kept = asked.map((f) => [f.name, a[f.name]] as const).filter(([, v]) => v !== '' && v !== null && v !== undefined);
    return { ...Object.fromEntries(kept), furnished_items: a.lease_type === 'vide' ? [] : a.furnished_items };
}

/**
 * The parts of a home a landlord photographs. A bedroom is stored by its number; any other
 * part by its key, in `room_label`, so that each reader sees its name in their own language.
 */
type Translate = (key: string, params?: Record<string, string | number>, fallback?: string) => string;

const NAMED = ['main', 'kitchen', 'bathroom', 'living', 'other'];

/** `bedrooms` are the numbers of the rooms to let; a home without a room list is a studio. */
export const photoSpaces = (bedrooms: number[]): string[] =>
    bedrooms.length ? [...bedrooms.map((n) => `bedroom:${n}`), 'kitchen', 'bathroom', 'living', 'other'] : ['main', 'kitchen', 'bathroom', 'other'];

export const bedroomOf = (space: string): number | null =>
    space.startsWith('bedroom:') ? Number(space.split(':')[1]) : null;

export function photoSpaceName(t: Translate, space: string): string {
    const bedroom = bedroomOf(space);
    return bedroom === null ? t(`photoGuide.spaces.${space}`) : t('property.create.layout.bedroomTitle', { number: bedroom + 1 });
}

/** What the server stores with a photo of this part of the home. */
export function photoTag(t: Translate, space: string | null) {
    const bedroom = space === null ? null : bedroomOf(space);
    return { room_index: bedroom, room_label: bedroom === null ? space : photoSpaceName(t, space as string) };
}

/** A photo's place in the reader's language. Older photos carry free text, shown as it is. */
export function photoPlace(t: Translate, photo: { room_label?: string | null; room_index?: number | null }): string | undefined {
    if (typeof photo.room_index === 'number') return photoSpaceName(t, `bedroom:${photo.room_index}`);
    return photo.room_label && NAMED.includes(photo.room_label) ? photoSpaceName(t, photo.room_label) : photo.room_label ?? undefined;
}

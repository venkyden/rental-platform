/** Accounts that list homes: owners, and agencies acting for them. */
export function listsHomes(role?: string | null): boolean {
    return role === 'landlord' || role === 'property_manager';
}

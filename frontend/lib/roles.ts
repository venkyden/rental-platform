/** Accounts that list homes: owners, and agencies acting for them. */
export function listsHomes(role?: string | null): boolean {
    return role === 'landlord' || role === 'property_manager';
}

/** Switching to another role doesn't lift the agency rules (the backend decides the same way). */
export function isAgencyAccount(user?: { role?: string; available_roles?: string[] } | null): boolean {
    return user?.role === 'property_manager' || Boolean(user?.available_roles?.includes('property_manager'));
}

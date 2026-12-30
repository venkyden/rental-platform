/** Given names and surname as asked on forms; the account stores the full name. */
export function joinName(given: string, surname: string): string {
    return `${given} ${surname}`.trim().replace(/\s+/g, ' ');
}

/** The two form fields for an account's name. Without stored given names, the first word stands in. */
export function splitName(fullName?: string | null, firstName?: string | null): { given: string; surname: string } {
    const full = joinName(fullName ?? '', '');
    const first = joinName(firstName ?? '', '');
    if (first && ` ${full} `.toLowerCase().includes(` ${first.toLowerCase()} `)) {
        const at = ` ${full} `.toLowerCase().indexOf(` ${first.toLowerCase()} `);
        return { given: first, surname: joinName(full.slice(0, at), full.slice(at + first.length)) };
    }
    const [given = '', ...rest] = full.split(' ');
    return { given, surname: rest.join(' ') };
}

/** A name in the messages. The server leaves it out when it may not be shown yet. */
export function shownName(name: string | null | undefined, role: 'landlord' | 'tenant', t: (key: string) => string): string {
    if (name === '[Deleted User]') return t('dashboard.inbox.status.deletedUser');
    return name || t(`conversation.${role}`);
}

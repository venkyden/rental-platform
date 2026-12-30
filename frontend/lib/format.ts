/** Amounts and times written the way each language writes them. */
export function localeOf(language: string): string {
    return language === 'fr' ? 'fr-FR' : 'en-GB';
}

/** "800 €" in French, "€800" in English; cents only when there are some. */
export function euros(given: number | string, language: string): string {
    const amount = Number(given); // the API sends amounts as text ("540.00")
    const digits = Number.isInteger(amount) ? 0 : 2;
    return new Intl.NumberFormat(localeOf(language), {
        style: 'currency', currency: 'EUR', minimumFractionDigits: digits, maximumFractionDigits: digits,
    }).format(amount);
}

/** "21,5 m²" in French, "21.5 m²" in English. */
export function squareMetres(size: number | string, language: string): string {
    return `${new Intl.NumberFormat(localeOf(language), { maximumFractionDigits: 1 }).format(Number(size))} m²`;
}

/** "12 janvier 2027" / "12 January 2027". */
export function longDate(date: Date | string, language: string): string {
    return new Intl.DateTimeFormat(localeOf(language), { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(date));
}

/** "il y a 2 h" / "2 hr ago"; the date once a week has passed. */
export function timeAgo(date: string, language: string): string {
    const minutes = Math.max(0, Math.floor((Date.now() - new Date(date).getTime()) / 60_000));
    const ago = new Intl.RelativeTimeFormat(localeOf(language), { numeric: 'auto', style: 'short' });
    if (minutes < 60) return ago.format(-minutes, 'minute');
    if (minutes < 24 * 60) return ago.format(-Math.floor(minutes / 60), 'hour');
    if (minutes < 7 * 24 * 60) return ago.format(-Math.floor(minutes / (24 * 60)), 'day');
    return longDate(date, language);
}

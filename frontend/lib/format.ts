/** Amounts and times written the way each language writes them. */
export function localeOf(language: string): string {
    return language === 'fr' ? 'fr-FR' : 'en-GB';
}

/** "800 €" in French, "€800" in English; cents only when there are some. */
export function euros(amount: number, language: string): string {
    const digits = Number.isInteger(amount) ? 0 : 2;
    return new Intl.NumberFormat(localeOf(language), {
        style: 'currency', currency: 'EUR', minimumFractionDigits: digits, maximumFractionDigits: digits,
    }).format(amount);
}

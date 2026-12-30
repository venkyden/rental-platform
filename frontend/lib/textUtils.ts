/**
 * Helper to unescape HTML entities (e.g. &#x27;, &quot;, &amp;)
 * so text rendered in React components displays plain characters correctly.
 */
export function decodeHtmlEntities(text: any): string {
    if (text === null || text === undefined) return '';
    const str = typeof text === 'string' ? text : String(text);
    return str
        .replace(/&#x27;/g, "'")
        .replace(/&#39;/g, "'")
        .replace(/&apos;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>');
}

/** A description written in both languages is stored under two headings. */
export function splitDescription(text: string): { en?: string; fr?: string } {
    return {
        en: text.match(/### English\n([\s\S]*?)(?=\n\n### Français|$)/)?.[1].trim(),
        fr: text.match(/### Français\n([\s\S]*?)(?=\n\n### English|$)/)?.[1].trim(),
    };
}

/** The description in the reader's language, or in the one there is. */
export function descriptionIn(text: string | null | undefined, language: string): string {
    const plain = decodeHtmlEntities(text);
    const { en, fr } = splitDescription(plain);
    return (language === 'fr' ? fr || en : en || fr) || plain;
}

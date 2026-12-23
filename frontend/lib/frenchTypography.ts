// French typography puts a non-breaking space before : ; ! ? » € % and after «,
// so the sign never wraps onto a line of its own. Copy in i18n.ts is written with
// ordinary spaces (no invisible characters in source); this swaps them at render time.
// Only a space that is already there is replaced: "https://" and "10:30" are untouched.
export function frenchTypography(text: string): string {
    return text.replace(/ ([:;!?»€%])/g, ' $1').replace(/« /g, '« ');
}

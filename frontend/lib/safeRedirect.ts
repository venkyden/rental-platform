// Decoding rounds before a value is treated as hostile. Four layers of
// encoding is already well past anything a real link produces.
const MAX_DECODE_ROUNDS = 4;

// ASCII control characters, including tab, LF and CR. The URL parser silently
// drops tab/LF/CR anywhere in a URL, so "/\t/evil.com" becomes "//evil.com".
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const WHITESPACE = /\s/;
const SCHEME = /^[a-z][a-z\d+\-.]*:/i;

/** True when one form (raw or decoded) of the value is a plain same-origin path. */
function isPlainPath(value: string): boolean {
    if (CONTROL_CHARS.test(value)) return false;
    // Browsers normalise "\" to "/" (WHATWG URL), so "/\evil.com" resolves
    // to "//evil.com".
    if (value.includes('\\')) return false;
    // Exactly one leading slash: "//evil.com" is protocol-relative.
    if (!value.startsWith('/') || value.startsWith('//')) return false;
    // No whitespace in the path itself. Encoded spaces in a query string
    // ("/search?q=Saint%20Malo") cannot change the host, so they are allowed.
    const pathPart = value.split(/[?#]/, 1)[0];
    if (WHITESPACE.test(pathPart)) return false;
    // No scheme straight after the slash ("/javascript:...").
    if (SCHEME.test(value.slice(1))) return false;
    return true;
}

/**
 * Sanitise a redirect path before navigation (open-redirect guard).
 *
 * Only same-origin relative paths are accepted. The value is checked as given
 * and again after every round of URL-decoding, so encoded and double-encoded
 * tricks ("/%2F/evil.com", "/%252F%252Fevil.com", "/%09/evil.com",
 * "/%5Cevil.com") are caught whichever layer ends up decoding them. Anything
 * that fails returns `fallback`. A value that passes is returned exactly as
 * given, so a legitimate query string keeps its encoding.
 */
export function safeRedirectPath(path: unknown, fallback = '/dashboard'): string {
    if (typeof path !== 'string' || !path) return fallback;

    let current = path;
    for (let round = 0; ; round++) {
        if (!isPlainPath(current)) return fallback;
        let decoded: string;
        try {
            decoded = decodeURIComponent(current);
        } catch {
            return fallback;
        }
        if (decoded === current) return path;
        if (round >= MAX_DECODE_ROUNDS) return fallback;
        current = decoded;
    }
}

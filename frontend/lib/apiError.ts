/**
 * Turn a failed API call into one readable, translated sentence.
 *
 * FastAPI answers in two shapes: an HTTPException carries `detail` as a
 * string (400, 401, 403...), a request-validation failure (422) carries
 * `detail` as an array of `{ loc, msg, type }` objects. Known server
 * sentences map to translation keys; anything unknown falls back to the
 * caller's own message rather than showing raw English, "[object Object]"
 * or an internal error name.
 */

type Translate = (key: string, params?: Record<string, string | number>, fallback?: string) => string;

interface ValidationItem {
    loc?: (string | number)[];
    msg?: string;
    type?: string;
}

// Sentences raised in backend/app/routers (auth.py, visits.py), matched loosely so a small
// rewording on the server still lands on the right message.
const KNOWN_DETAILS: [RegExp, string, string][] = [
    [/email (is )?(already registered|now already in use|already in use)/i, 'auth.apiErrors.emailTaken', 'An account already uses this email. Sign in instead, or reset your password.'],
    [/incorrect email or password/i, 'auth.apiErrors.badCredentials', 'That email and password do not match.'],
    [/incorrect (old )?password/i, 'auth.apiErrors.badPassword', 'That password is not right.'],
    [/account is inactive/i, 'auth.apiErrors.inactive', 'This account is switched off. Write to us if you think this is a mistake.'],
    [/too many/i, 'auth.apiErrors.tooMany', 'Too many tries. Wait a few minutes, then try again.'],
    [/verify your email/i, 'auth.apiErrors.verifyFirst', 'Confirm your email first: open the link we sent you.'],
    [/reset (token|link)/i, 'auth.apiErrors.resetLink', 'This reset link has expired or was already used. Ask for a new one.'],
    [/verification token/i, 'auth.apiErrors.verifyLink', 'This confirmation link has expired or was already used.'],
    [/email is already verified/i, 'auth.apiErrors.alreadyVerified', 'This email is already confirmed.'],
    [/google sign-in is not configured/i, 'auth.apiErrors.googleUnavailable', 'Google sign-in is not available right now. Use your email instead.'],
    [/google/i, 'auth.apiErrors.googleRetry', 'Google sign-in did not go through. Try again.'],
    [/^visit_time_taken$/, 'visits.errors.taken', 'This time is no longer available, or overlaps another one.'],
    [/^visit_already_asked$/, 'visits.errors.alreadyAsked', 'You have already asked to visit this home.'],
    [/^visit_over$/, 'visits.errors.over', 'This visit is over.'],
    [/^unreadable_media$|^invalid image type$/i, 'auth.apiErrors.notAPhoto', 'This file is not a photo or video we can read. Pick another one.'],
    [/verification code has expired|invalid or expired verification code/i, 'photoGuide.linkExpired', 'This link has expired. Ask for a new one from your listing.'],
    [/maximum 1 video/i, 'properties.new.oneVideo', 'Only one video per listing.'],
    [/invalid or expired token/i, 'auth.apiErrors.linkExpired', 'This link has expired or was already used.'],
];

function fromValidationItem(item: ValidationItem, t: Translate): string {
    const field = String(item.loc?.[item.loc.length - 1] ?? '');
    const msg = item.msg ?? '';
    const type = item.type ?? '';

    if (field === 'password' || field === 'new_password') {
        if (type === 'string_too_short') return t('auth.password.errors.tooShort', undefined, 'Your password needs at least 8 characters.');
        if (type === 'string_too_long') return t('auth.password.errors.tooLong', undefined, 'Your password can have at most 128 characters.');
        if (/uppercase/i.test(msg)) return t('auth.password.errors.upper', undefined, 'Your password needs a capital letter.');
        if (/lowercase/i.test(msg)) return t('auth.password.errors.lower', undefined, 'Your password needs a small letter.');
        if (/digit/i.test(msg)) return t('auth.password.errors.digit', undefined, 'Your password needs a number.');
        if (/special/i.test(msg)) return t('auth.password.errors.symbol', undefined, 'Your password needs one of these symbols: ! @ # $ % ^ & * ( ) , . ? " : { } | < >');
        return t('auth.password.errors.generic', undefined, 'Your password does not meet the rules.');
    }
    if (field === 'email' || field === 'new_email' || field === 'username') {
        return t('auth.apiErrors.emailInvalid', undefined, 'Enter a valid email address.');
    }
    if (field === 'full_name') {
        return t('auth.apiErrors.nameInvalid', undefined, 'Your name cannot contain the signs < or >.');
    }
    if (field === 'phone') {
        return t('auth.apiErrors.phoneInvalid', undefined, 'Enter a shorter phone number.');
    }
    return t('auth.apiErrors.checkFields', undefined, 'Some details look wrong. Check the form and try again.');
}

export function apiErrorMessage(err: unknown, t: Translate, fallback: string): string {
    const e = err as { response?: { status?: number; data?: { detail?: unknown } }; request?: unknown } | null;
    const response = e?.response;

    if (!response) {
        // The request left but nothing came back: offline, DNS, CORS, timeout.
        if (e && e.request) return t('auth.apiErrors.network', undefined, "We can't reach Roomivo right now. Check your connection and try again.");
        return fallback;
    }

    const status = response.status ?? 0;
    const detail = response.data?.detail;

    if (status === 429) return t('auth.apiErrors.tooMany', undefined, 'Too many tries. Wait a few minutes, then try again.');

    if (Array.isArray(detail)) {
        const messages = detail.map((d) => (typeof d === 'string' ? fallback : fromValidationItem(d as ValidationItem, t)));
        return [...new Set(messages)].join(' ');
    }

    if (status >= 500) return t('auth.apiErrors.server', undefined, 'Something went wrong on our side. Try again in a moment.');

    if (typeof detail === 'string') {
        for (const [pattern, key, english] of KNOWN_DETAILS) {
            if (pattern.test(detail)) return t(key, undefined, english);
        }
    }
    return fallback;
}

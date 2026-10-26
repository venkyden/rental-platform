import { test, expect } from '@playwright/test';
import { safeRedirectPath } from '../lib/safeRedirect';

/**
 * Open-redirect guard. Pure function, no server: every value a sign-in
 * `returnUrl` or an API `redirect_path` could carry must either stay on this
 * origin or fall back.
 */

const FALLBACK = '/dashboard';

const hostile: [string, string][] = [
    ['absolute URL', 'https://evil.com'],
    ['protocol-relative', '//evil.com'],
    ['protocol-relative with path', '//evil.com/dashboard'],
    ['backslash after slash', '/\\evil.com'],
    ['backslash first', '\\\\evil.com'],
    ['encoded backslash', '/%5Cevil.com'],
    ['encoded slash', '/%2Fevil.com'],
    ['fully encoded protocol-relative', '%2F%2Fevil.com'],
    ['double-encoded slash', '/%252Fevil.com'],
    ['double-encoded backslash', '/%255Cevil.com'],
    ['triple-encoded slash', '/%25252Fevil.com'],
    ['encoded tab', '/%09/evil.com'],
    ['encoded line feed', '/%0a/evil.com'],
    ['encoded carriage return', '/%0d/evil.com'],
    ['double-encoded tab', '/%2509/evil.com'],
    ['raw tab', '/\t/evil.com'],
    ['raw line feed', '/\n/evil.com'],
    ['null byte', '/%00/evil.com'],
    ['delete character', '/%7f/evil.com'],
    ['space in path', '/ /evil.com'],
    ['encoded space in path', '/%20/evil.com'],
    ['javascript scheme', 'javascript:alert(1)'],
    ['javascript after slash', '/javascript:alert(1)'],
    ['data scheme', 'data:text/html,hi'],
    ['relative without slash', 'evil.com'],
    ['dot relative', './dashboard'],
    ['malformed escape', '/%E0%A4%A'],
    ['empty string', ''],
    ['dot segment then double slash', '/.//evil.com'],
    ['parent segment then double slash', '/a/..//evil.com'],
    ['encoded dot segment', '/%2e//evil.com'],
    ['double-encoded dot segment', '/%252e//evil.com'],
];

const legitimate: string[] = [
    '/dashboard',
    '/onboarding',
    '/invite/abc123',
    '/properties/42?tab=photos',
    '/search?city=Lyon&max=650',
    '/search?q=Saint%20Malo',
    '/search?city=Lyon&month=2026-09#results',
    '/settings/account',
    '/search?q=100%25',
    '/search?q=%E2%9C%93&city=Lyon',
    '/properties/42?ref=a%2Fb',
];

test.describe('safeRedirectPath', () => {
    for (const [name, value] of hostile) {
        test(`rejects ${name}`, () => {
            expect(safeRedirectPath(value)).toBe(FALLBACK);
        });
    }

    for (const value of legitimate) {
        test(`keeps ${value}`, () => {
            expect(safeRedirectPath(value)).toBe(value);
        });
    }

    test('rejects values that are not strings', () => {
        for (const value of [undefined, null, 42, {}, ['/dashboard']]) {
            expect(safeRedirectPath(value)).toBe(FALLBACK);
        }
    });

    test('uses the given fallback', () => {
        expect(safeRedirectPath('//evil.com', '/')).toBe('/');
    });
});

import { test, expect } from '@playwright/test';
import { frenchTypography } from '../lib/frenchTypography';
import { translations } from '../lib/i18n';

/**
 * French copy is written with ordinary spaces; t() swaps the space before
 * : ; ! ? » € % (and after «) for a non-breaking one when the language is French.
 */

const NBSP = ' ';

test.describe('French typography', () => {
    test('a space before high punctuation becomes non-breaking', () => {
        expect(frenchTypography('Compris : oui ; vraiment ! Sûr ?')).toBe(`Compris${NBSP}: oui${NBSP}; vraiment${NBSP}! Sûr${NBSP}?`);
        expect(frenchTypography('Loyer : 700 € — 33 %')).toBe(`Loyer${NBSP}: 700${NBSP}€ — 33${NBSP}%`);
        expect(frenchTypography('Utiliser « {{query}} » tel quel')).toBe(`Utiliser «${NBSP}{{query}}${NBSP}» tel quel`);
    });

    test('text without a space before the sign is left alone', () => {
        for (const s of ['https://roomivo.eu', 'Rendez-vous à 10:30', 'Bail vide', 'ex. 700']) {
            expect(frenchTypography(s)).toBe(s);
        }
    });

    test('French copy itself holds no invisible spaces: they are added at render time', () => {
        const strings: string[] = [];
        const walk = (o: unknown) => {
            if (typeof o === 'string') strings.push(o);
            else if (o && typeof o === 'object') Object.values(o).forEach(walk);
        };
        walk(translations.fr);
        expect(strings.filter((s) => /[  ]/.test(s))).toEqual([]);
    });
});

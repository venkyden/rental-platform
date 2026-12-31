import { test, expect } from '@playwright/test';
import { readAd } from '../lib/adText';

/** Reading a pasted advert (lib/adText.ts). Pure functions, no browser. Adverts are invented. */
const NOW = new Date(2026, 11, 31, 12);
const read = (text: string) => readAd(text, NOW);
const without = (text: string) => { const { description: _d, trimmed: _t, ...facts } = read(text); return facts; };

test('a classified advert with its list of features', () => {
    expect(without(`Appartement T3 meublé proche tram
44000 Nantes
Loyer : 1 250,50 € charges comprises
Dont 90 € de charges
Dépôt de garantie : 2 321 €
Surface habitable : 65,5 m²
Chambre 1 de 12 m², chambre 2 de 10 m², balcon de 6 m²
Classe énergie : C (139 kWh/m²/an)
GES : A (6 kg CO2/m²/an)
Disponible à partir du 1er février 2027`)).toEqual({
        property_type: 'apartment', city: 'Nantes', postal_code: '44000', size_sqm: 65.5, bedrooms: 2, furnished: true,
        monthly_rent: 1250.5, charges_included: true, charges: 90, deposit: 2321, available_from: '2027-02-01',
        dpe_rating: 'C', dpe_value: 139, ges_rating: 'A', ges_value: 6,
    });
});

test('an everyday message', () => {
    expect(without('Bonjour, je loue un studio meublé de 21 m² à 500 m de la fac. 540€ + 40€ de charges, caution 1 mois. Libre le 15/01/27.')).toEqual({
        property_type: 'studio', bedrooms: 0, size_sqm: 21, furnished: true, monthly_rent: 540, charges: 40, charges_included: false, deposit: 540, available_from: '2027-01-15',
    });
});

test('an advert in English', () => {
    expect(without('Unfurnished flat, 2 bedrooms, 48 sqm in Nantes (44300). Rent: €800 per month excluding charges. Deposit: €800. Available from March.')).toEqual({
        property_type: 'apartment', city: 'Nantes', postal_code: '44300', bedrooms: 2, size_sqm: 48, furnished: false, monthly_rent: 800, charges_included: false, deposit: 800, available_from: '2027-03-01',
    });
});

for (const [text, money] of [
    ['Loyer 540 € HC, 580 € CC', { monthly_rent: 540, charges_included: false, charges: 40 }],
    ['Loyer charges comprises : 580 €', { monthly_rent: 580, charges_included: true }],
    ['580€/mois CC dont 40€ de charges', { monthly_rent: 580, charges_included: true, charges: 40 }],
    ['Loyer hors charges : 540 €\nCharges : 40 €\nCaution : 1080 €', { monthly_rent: 540, charges_included: false, charges: 40, deposit: 1080 }],
    ['Loyer : 540 €\nCharges : 40 €', { monthly_rent: 540, charges: 40 }], // included or not: the landlord says
    ['1.200 euros par mois, honoraires 300 €', { monthly_rent: 1200 }],
    ['Loyer 540 € ou 600 € en été', { monthly_rent: 540 }],
    ['Loyer 540 €. Loyer 560 € avec parking', {}], // two rents
    ['Dépenses annuelles d\'énergie entre 450 € et 650 € par an. Loyer 600 €', { monthly_rent: 600 }],
    ['Revenus demandés : 1800 €', {}],
    ['Prix 600 euros charges non comprises, caution 600 euros', { monthly_rent: 600, charges_included: false, deposit: 600 }],
    ['Loyer 520 € charges comprises (eau, internet). APL possible 180 €.', { monthly_rent: 520, charges_included: true }],
    ['90 € la nuit, 450 € par semaine', {}],
] as const) test(`money: ${text.replace(/\n/g, ' / ')}`, () => {
    const { monthly_rent, charges, charges_included, deposit } = read(text);
    expect(JSON.parse(JSON.stringify({ monthly_rent, charges, charges_included, deposit }))).toEqual(money);
});

for (const [text, facts] of [
    ['Peut être loué meublé ou loué vide', {}],
    ['Appartement non meublé, cuisine équipée et meublée', { property_type: 'apartment', furnished: false }],
    ['DPE à venir', {}],
    ['DPE EN COURS', {}],
    ['DPE : D / GES : B', { dpe_rating: 'D', ges_rating: 'B' }],
    ['Maison de 90 m² avec jardin de 200 m²', { property_type: 'house', size_sqm: 90 }],
    ['Loue chambre dans une maison, chambre de 12 m²', { property_type: 'room' }],
    ['T4 avec 2 chambres', { property_type: 'apartment', bedrooms: 2 }],
    ['Coloc 4 chambres dans maison de 110 m2. 2 chambres disponibles', { property_type: 'house', size_sqm: 110 }],
    ['F2 lumineux', { property_type: 'apartment', bedrooms: 1 }],
    ['Disponible le 31/02/2027', {}],
    ['Disponible depuis le 1er décembre 2026', {}],
    ['85600 Montaigu, calme', { postal_code: '85600', city: 'Montaigu' }],
    ['', {}],
] as const) test(`facts: ${text || '(nothing)'}`, () => expect(without(text)).toEqual(facts));

test('contact details and the street never reach the public text', () => {
    const { description, trimmed } = read(`Studio calme au 12 rue des Essais, refait à neuf.
Appelez-moi au 06 12 34 56 78. Animaux acceptés.
priya@example.com
Plus de photos sur https://example.com/studio`);
    expect(description).toBe('Studio calme, refait à neuf.\nAnimaux acceptés.');
    expect(trimmed).toBe(true);
    expect(read('Studio calme.').trimmed).toBe(false);
});

/**
 * Reads the text of a landlord's own advert and fills in what the listing form asks.
 * Local rules only: no AI, no network, French and English. When the text is unclear or says
 * two things, the answer is left out: a wrong rent is worse than a question to answer.
 */
import { fold, MONTH_NAMES } from './smartSearch';

export interface AdFacts {
    property_type?: 'studio' | 'apartment' | 'house' | 'room';
    city?: string;
    postal_code?: string;
    size_sqm?: number;
    bedrooms?: number;
    furnished?: boolean;
    monthly_rent?: number;
    charges?: number;
    charges_included?: boolean;
    deposit?: number;
    available_from?: string;
    dpe_rating?: string;
    ges_rating?: string;
    dpe_value?: number;
    ges_value?: number;
    description?: string;
    /** Phone numbers, e-mail addresses, links or the street were taken out of the description. */
    trimmed: boolean;
}

/** The one value everything agrees on, or nothing. */
const only = <T>(values: T[]): T | undefined => (new Set(values).size === 1 ? values[0] : undefined);
const number = (raw: string) => Number(raw.replace(/ |\.(?=\d{3})/g, '').replace(',', '.'));

const HOME = /\b(?:studio|studette|appartement|appart|maison|villa|logement|[tf]\d|flat|apartment|house|home)\b/;
// Not the size of the home: a room, a terrace, a neighbour.
const PART = /\b(chambres?|sejour|salon|cuisine|terrasse|balcon|jardin|cave|garage|parking|piece de vie|salle|bureau|mezzanine|loggia|cour|terrain|bedrooms?|living|kitchen|terrace|balcony|garden)\b[^,.;\n]*$/;

function readSurface(text: string): number | undefined {
    const found = [...text.matchAll(/(?<![\d.,])(\d{1,4}(?:[.,]\d{1,2})?) ?(?:m2|m²|metres? carres?|sqm|square met(?:er|re)s?)(?![a-z0-9])/g)]
        .map((m) => ({ size: number(m[1]), before: text.slice(0, m.index).split('\n').pop()! }))
        .filter(({ size }) => size >= 1 && size <= 1000);
    const said = found.filter(({ before }) => /\b(surface|superficie|living area|floor area)\b[^\d]*$/.test(before));
    return only((said.length ? said : found.filter(({ before }) => !PART.test(before.split(/[,.;]/).pop()!.split(HOME).pop()!))).map(({ size }) => size));
}

function readType(text: string): AdFacts['property_type'] {
    if (/\b(chambre (?:meublee |privee )?(?:a louer|chez l'habitant|en coloc|dans (?:une?|notre|mon|ma|grand))|loue (?:une |ma )?chambre|private room|room (?:to rent|for rent|in a))/.test(text)) return 'room';
    const kinds = [[/\b(studio|studette)s?\b/, 'studio'], [/\b(maison|villa|house)\b(?! de quartier| medicale)/, 'house'], [/\b(appartement|appart|apartment|flat|duplex|[tf][1-9])\b/, 'apartment']] as const;
    // The word that comes first is the subject: "Studio dans une maison".
    return kinds.map(([word, kind]) => ({ kind, at: text.search(word) })).filter(({ at }) => at >= 0).sort((a, b) => a.at - b.at)[0]?.kind;
}

function readBedrooms(text: string): number | undefined {
    const words: Record<string, number> = { deux: 2, trois: 3, quatre: 4, cinq: 5, two: 2, three: 3, four: 4, five: 5 };
    const said = only([...text.matchAll(/\b(\d|deux|trois|quatre|cinq|two|three|four|five) (?:grandes? |belles? |vraies? )?(?:chambres?|bedrooms?)\b/g)].map((m) => words[m[1]] ?? Number(m[1])));
    if (said !== undefined) return said;
    // In France a "T3" or "3 pièces" is a living room and two bedrooms.
    const rooms = only([...text.matchAll(/\b[tf]([1-9])\b|\b([1-9]) pieces\b/g)].map((m) => Number(m[1] ?? m[2])));
    return rooms === undefined ? undefined : rooms - 1;
}

function readFurnished(text: string): boolean | undefined {
    const clean = text.replace(/meublee? ?\/ ?non[ -]meublee?|(?:cuisine|semi|partiellement)[^,.;\n]{0,25}?[ -]meublee?/g, ' ');
    const without = /\bnon[ -]?meublee?s?\b|\bmeublee? ?: ?non\b|\bunfurnished\b|\b(?:loue[er]?|location|appartement|studio|maison|logement) (?:vide|nue?)\b/g;
    const no = without.test(clean);
    const yes = /\bmeublee?s?\b|\bfurnished\b/.test(clean.replace(without, ' '));
    return no === yes ? undefined : yes;
}

// What an amount is about, told by the nearest words.
const ABOUT: [RegExp, string][] = [
    [/depot de garantie|caution|\bdg\b|deposit/g, 'deposit'],
    [/honoraires|\bfrais\b|\bfees?\b|energie|energetique|depenses|electricite|chauffage|\btaxe|assurance|garant|revenus?|salaire|income|bills|complement|internet|menage|parking|garage|\bapl\b|\bcaf\b/g, 'other'],
    [/charges? comprises?|\bcc\b|tout compris|toutes charges|charges incluses|all inclusive|(?:bills|charges) included/g, 'rent-with'],
    [/hors[ -]charges?|charges? non (?:comprises?|incluses?)|\bhc\b|excluding (?:charges|bills)/g, 'rent-without'],
    [/charges|provisions?/g, 'charges'],
    [/loyer|\brent\b|\bprix\b/g, 'rent'],
];

function subject(text: string, last: boolean): string | undefined {
    let best: { at: number; end: number; about: string } | undefined;
    for (const [words, about] of ABOUT) {
        for (const m of text.matchAll(words)) {
            const at = m.index!, end = at + m[0].length;
            if (best && at >= best.at && end <= best.end) continue; // "charges" inside "charges comprises"
            if (!best || (last ? end > best.end : at < best.at)) best = { at, end, about };
        }
    }
    return best?.about;
}

function readMoney(text: string): Pick<AdFacts, 'monthly_rent' | 'charges' | 'charges_included' | 'deposit'> {
    const amount = /(?<![\d.,])(?:€ ?(\d{1,2}[ .]\d{3}|\d{1,5}(?:[.,]\d{1,2})?)|(\d{1,2}[ .]\d{3}(?:,\d{1,2})?|\d{1,5}(?:[.,]\d{1,2})?) ?(?:€|euros?\b|eur\b))/g;
    const found: Record<string, number[]> = {};
    for (const line of text.split(/\n|[;•]|\. /)) {
        const amounts = [...line.matchAll(amount)];
        amounts.forEach((m, i) => {
            const start = i ? amounts[i - 1].index! + amounts[i - 1][0].length : 0;
            const end = m.index! + m[0].length;
            const before = line.slice(start, m.index), after = line.slice(end, amounts[i + 1]?.index);
            if (/^ ?(?:\/|par|per|a) ?(?:an|annee|year|semaine|week|nuit|night|jour|day)\b/.test(after)) return;
            // Straight after the amount: "540 € HC", "40 € de charges", "540 € de caution".
            const close = /^[ (]*(?:\/ ?mois|par mois|per month|a month|mensuels?|ttc)?(?:, (?=charges? (?:compri|inclu|non)|hors|cc\b|hc\b|tout))?[ (]*(?:de |d'|of |en )?((?:hors|charges|cc\b|hc\b|tout|toutes|caution|depot|provision|frais|honoraires|loyer|all|excluding|bills|deposit|rent\b)[^,)+]*)/.exec(after);
            const named = subject(before, true);
            let about = (close && subject(close[1], false)) ?? named;
            // "Dépôt de garantie : 540 € hors charges" is still the deposit.
            if (named === 'deposit' && /:\s*$/.test(before)) about = named;
            // "Loyer charges comprises : 580 €" / "Loyer : 580 € charges comprises" / "540 € + 40 €"
            if (!about && i && /^\s*\+\s*$/.test(before)) about = 'charges';
            if (!about && (/^ ?(?:\/ ?mois|par mois|per month|a month|mensuel)/.test(after) || (i + 1 < amounts.length && /^\s*\+\s*$/.test(after)))) about = 'rent';
            if (about) (found[about] ??= []).push(number(m[1] ?? m[2]));
        });
    }
    const result: ReturnType<typeof readMoney> = {};
    const plausible = (values?: number[]) => { const value = only(values ?? []); return value && value >= 50 && value <= 20000 ? value : undefined; };
    const [bare, net, all] = [plausible(found.rent), plausible(found['rent-without']), plausible(found['rent-with'])];
    let charges = only(found.charges ?? []);
    const clash = ['rent', 'rent-without', 'rent-with'].some((key) => new Set(found[key]).size > 1);
    if (net && !clash) {
        Object.assign(result, { monthly_rent: net, charges_included: false });
        if (charges === undefined && all && all > net) charges = Math.round((all - net) * 100) / 100;
    } else if (all && !clash && (!bare || bare === all)) {
        Object.assign(result, { monthly_rent: all, charges_included: true });
    } else if (bare && !clash) {
        result.monthly_rent = bare;
        // "Loyer 540 €, 580 € charges comprises", "540 € + 40 € de charges"
        if (all && all > bare) {
            result.charges_included = false;
            charges ??= Math.round((all - bare) * 100) / 100;
        } else if (/€\s*(?:\/ ?mois|par mois)?\s*\+|\+\s*\d+[^\n]{0,8}€?[^\n]{0,6}charges/.test(text) && charges !== undefined) {
            result.charges_included = false;
        }
    }
    if (charges !== undefined && result.monthly_rent && charges < result.monthly_rent) result.charges = charges;

    const deposit = plausible(found.deposit);
    const months = /(?:caution|depot de garantie|deposit)[^\d\n€]{0,12}\b(1|2|un|deux|one|two) (?:mois|months?)\b|\b(1|2|un|deux|one|two) (?:mois|months?)['’ ]*(?:de |of )?(?:caution|depot|deposit)/.exec(text);
    if (deposit) result.deposit = deposit;
    else if (!found.deposit && months && result.monthly_rent && result.charges_included === false)
        result.deposit = result.monthly_rent * (/2|deux|two/.test(months[1] ?? months[2]) ? 2 : 1); // months of rent without charges
    return result;
}

function readDate(text: string, now: Date): string | undefined {
    const names = MONTH_NAMES.map(([n]) => n).join('|');
    const lead = "(?:disponible|dispo|libre|available|free|libere)[^\\n.\\d]{0,30}?";
    const day = new RegExp(`${lead}\\b(?:(\\d{1,2})(?:er|st|nd|rd|th)? (${names})|(?:a partir de|a partir du|des|from) (${names}))\\b\\.?(?: (20\\d{2}))?`).exec(text);
    const figures = new RegExp(`${lead}\\b(\\d{1,2})[/.-](\\d{1,2})[/.-](20\\d{2}|\\d{2})\\b`).exec(text);
    let year: number, month: number, date: number;
    if (figures) {
        [date, month, year] = [Number(figures[1]), Number(figures[2]), Number(figures[3]) % 100 + 2000];
    } else if (day) {
        const name = day[2] ?? day[3];
        month = MONTH_NAMES.find(([n]) => n.split('|').includes(name))![1];
        date = Number(day[1] ?? 1);
        year = day[4] ? Number(day[4]) : now.getFullYear() + (new Date(now.getFullYear(), month - 1, date) < new Date(now.getFullYear(), now.getMonth(), now.getDate()) ? 1 : 0);
    } else return undefined;
    const when = new Date(year, month - 1, date);
    // Not a real day ("31/02"), or already past: the home is free now, and the form's empty date says so.
    if (when.getDate() !== date || when.getMonth() !== month - 1 || when <= now) return undefined;
    return `${year}-${String(month).padStart(2, '0')}-${String(date).padStart(2, '0')}`;
}

function readEnergy(text: string, typed: string): Pick<AdFacts, 'dpe_rating' | 'ges_rating' | 'dpe_value' | 'ges_value'> {
    // A capital letter as typed: "DPE à venir" is not class A, "DPE en cours" not class E.
    const letter = (words: string) => only([...text.matchAll(new RegExp(`(?:${words})(?: ?\\([a-z ]+\\))? ?[:=-]? ?(?:classe ?)?([a-g])(?![a-z0-9'])(?! (?:venir|realiser|faire|jour|cours)\\b)`, 'g'))]
        .map((m) => typed[m.index! + m[0].length - 1]).filter((c) => /[A-G]/.test(c)));
    const value = (unit: string) => only([...text.matchAll(new RegExp(`(?<![\\d.,])(\\d{1,3}) ?${unit}`, 'g'))].map((m) => Number(m[1])));
    return {
        dpe_rating: letter("\\bdpe|classe (?:d'|de )?(?:energie|energetique)|energy (?:class|rating)"),
        ges_rating: letter('\\bges|classe climat|gaz a effet de serre'),
        dpe_value: value('kwh'),
        ges_value: value('kg'),
    };
}

const CONTACT = /(?:\+33|\b0) ?(?:\(0\) ?)?[1-9](?:[ .-]?\d{2}){4}\b|[\w.+-]+(?:@| ?\[at\] ?| ?\(at\) ?)[\w-]+\.\w{2,}|(?:https?:\/\/|www\.)\S+/gi;
const STREET = /(?:[,(]? ?(?:située? |located )?(?:au|à|at) |, ?)?\b\d{1,4}(?: ?(?:bis|ter))?,? (?:rue|avenue|av\.|boulevard|bd|place|chemin|allée|quai|impasse|cours|route|square|passage) [^,.;\n]{3,60}/gi;

/** The advert as typed, without what must not be public: ways around Roomivo, and the street. */
function publicText(typed: string): { description: string; trimmed: boolean } {
    const mark = '\u0001';
    const marked = typed.replace(CONTACT, mark).replace(STREET, ' ');
    const description = marked.split('\n')
        .map((line) => (line.includes(mark) ? line.split(/(?<=[.!?])\s+/).filter((sentence) => !sentence.includes(mark)).join(' ') : line).replace(/ {2,}/g, ' ').replace(/ ([,.])/g, '$1').trim())
        .join('\n').replace(/\n{3,}/g, '\n\n').trim();
    return { description, trimmed: marked !== typed };
}

/** Never throws. Only what was found is present. */
export function readAd(input: string, now: Date = new Date()): AdFacts {
    const typed = input.replace(/\r\n?/g, '\n').replace(/[^\S\n]/g, ' ').replace(/[’‘]/g, "'").slice(0, 10000);
    const text = fold(typed);
    const type = readType(text);
    const place = /\b((?:0[1-9]|[1-8]\d|9[0-8])\d{3})\b,? +([A-ZÀ-Ý][\p{L}'-]+(?: (?:[A-ZÀ-Ý][\p{L}'-]+|(?:sur|sous|les?|la|en|de|du|d'|l')(?= )))*)/u.exec(typed)
        ?? /([A-ZÀ-Ý][\p{L}'-]+(?: [A-ZÀ-Ý][\p{L}'-]+)*) ?\(?((?:0[1-9]|[1-8]\d|9[0-8])\d{3})\)/u.exec(typed);
    const [code, city] = place ? (/^\d/.test(place[1]) ? [place[1], place[2]] : [place[2], place[1]]) : [];
    const facts = {
        property_type: type, city, postal_code: code, size_sqm: readSurface(text),
        bedrooms: type === 'studio' ? 0 : type === 'room' ? undefined : readBedrooms(text),
        furnished: readFurnished(text), ...readMoney(text), available_from: readDate(text, now), ...readEnergy(text, typed), ...publicText(typed),
    };
    return Object.fromEntries(Object.entries(facts).filter(([, value]) => value !== undefined && value !== '')) as unknown as AdFacts;
}

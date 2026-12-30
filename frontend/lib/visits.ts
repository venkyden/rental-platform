import { localeOf } from '@/lib/format';

/** A visit time as the API gives it to one of its two sides. */
export interface Visit {
    id: string;
    property_id: string;
    property_title: string;
    start_time: string;
    end_time: string;
    is_video: boolean;
    room_index: number | null;
    is_host: boolean;
    is_booked: boolean;
    confirmed: boolean;
    visitor_name: string | null;
    address: string | null;
    meeting_link: string | null;
}

export type FreeTime = Pick<Visit, 'id' | 'start_time' | 'end_time' | 'is_video' | 'room_index'>;

// The home is in France; the person reading may not be. Every time is Paris time.
const timeZone = 'Europe/Paris';

export function visitDay(start: string, language: string): string {
    return new Intl.DateTimeFormat(localeOf(language), { weekday: 'long', day: 'numeric', month: 'long', timeZone }).format(new Date(start));
}

export function visitClock(start: string, language: string): string {
    return new Intl.DateTimeFormat(localeOf(language), { hour: '2-digit', minute: '2-digit', timeZone }).format(new Date(start));
}

/** Today in Paris plus some days, as a date field wants it: "2027-01-05". */
export function parisDate(daysFromNow = 0): string {
    return new Date(Date.now() + daysFromNow * 86_400_000).toLocaleDateString('sv-SE', { timeZone });
}

/** The moment a clock in Paris shows this date and time. */
export function parisToIso(date: string, time: string): string {
    const guess = new Date(`${date}T${time}:00Z`).getTime();
    const shown = new Date(`${new Date(guess).toLocaleString('sv-SE', { timeZone }).replace(' ', 'T')}Z`).getTime();
    return new Date(2 * guess - shown).toISOString();
}

/** Times grouped by day, in order. */
export function byDay<T extends { start_time: string }>(times: T[], language: string): [string, T[]][] {
    const days = new Map<string, T[]>();
    for (const time of times) {
        const day = visitDay(time.start_time, language);
        days.set(day, [...(days.get(day) ?? []), time]);
    }
    return [...days];
}

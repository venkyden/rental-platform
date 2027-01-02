/**
 * What the tabs of one browser tell each other about the session. They share one
 * sign-in cookie, so they must agree on who is signed in and when that person last did something.
 */
export const IDLE_LIMIT_MS = 60 * 60 * 1000;

/** The account signed in ('' after signing out). Other tabs hear of each change. */
export const ACCOUNT_KEY = 'roomivo_session_account';
const LAST_ACTIVE_KEY = 'roomivo_last_active';
const SIGN_OUT_PENDING_KEY = 'roomivo_sign_out_pending';

// Used when the browser refuses storage; each tab then counts for itself.
const memory: Record<string, string> = {};

function read(key: string): string | null {
    try { return localStorage.getItem(key); } catch { return memory[key] ?? null; }
}

function write(key: string, value: string) {
    try { localStorage.setItem(key, value); } catch { memory[key] = value; }
}

export const markActive = () => write(LAST_ACTIVE_KEY, String(Date.now()));
export const lastActive = () => Number(read(LAST_ACTIVE_KEY)) || Date.now();
export const isIdle = () => Date.now() - lastActive() > IDLE_LIMIT_MS;

/** A sign-out the server never heard of: the cookie still works, so it must not be used. */
export const signOutPending = () => read(SIGN_OUT_PENDING_KEY) === '1';
export const setSignOutPending = (pending: boolean) => write(SIGN_OUT_PENDING_KEY, pending ? '1' : '0');

export const announceAccount = (id: string) => write(ACCOUNT_KEY, id);

const TAB_KEY = 'roomivo_tab';
const TAB_LOCK = 'roomivo_tab_open';
let tabMarked = false;

/** Marks this tab as signed in. The mark survives a reload; the browser drops the lock when the tab closes. */
export function markTab() {
    if (tabMarked) return;
    tabMarked = true;
    try {
        sessionStorage.setItem(TAB_KEY, '1');
        navigator.locks.request(TAB_LOCK, { mode: 'shared' }, () => new Promise(() => {})).catch(() => {});
    } catch { /* storage or locks refused: see tabsWereClosed */ }
}

/** True when every signed-in tab was closed. False when the browser can't tell. */
export async function tabsWereClosed(): Promise<boolean> {
    try {
        if (sessionStorage.getItem(TAB_KEY)) return false;
        const { held = [] } = await navigator.locks.query();
        return !held.some((lock) => lock.name === TAB_LOCK);
    } catch {
        return false;
    }
}

/** The account a token belongs to, read without checking it: only the server's check counts. */
export function accountOf(token: string): string | null {
    try {
        return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).user_id ?? null;
    } catch {
        return null;
    }
}

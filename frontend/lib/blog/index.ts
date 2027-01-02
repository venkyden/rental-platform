import type { Language } from '../i18n';
import { landlords } from './landlords';
import type { Side } from './sources';
import { tenants } from './tenants';

export type { Reading, Side } from './sources';

/** When every link was last opened and checked (YYYY-MM-DD). */
export const CHECKED = '2027-01-02';

export const isBlogLanguage = (lang: string): lang is Language => lang === 'fr' || lang === 'en';

export const SIDES: Side[] = [tenants, landlords];

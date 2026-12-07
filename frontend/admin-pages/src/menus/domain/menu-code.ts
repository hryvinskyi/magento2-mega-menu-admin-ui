/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The identifier a new menu gets from its name, worked out the way the server works it out, so the form can show it
 * under the name before anything is sent. The server's answer decides: this copy is a hint for the person.
 *
 * Only the Latin capitals are lower-cased; every run of anything other than a Latin letter or a digit — "&", spaces,
 * accented letters and every other alphabet included — becomes one dash; dashes at the ends are dropped; the result is
 * cut to the length the server keeps, without a dash left at its end; a name with nothing left is "menu".
 */

/** The longest identifier the server keeps. */
export const IDENTIFIER_MAX_LENGTH = 64;

const FALLBACK = 'menu';

const trimDashes = (value: string): string => value.replace(/^-+|-+$/g, '');

export function identifierOf(name: string): string {
    const dashed = trimDashes(name.replace(/[^A-Za-z0-9]+/g, '-')).toLowerCase();
    const identifier = dashed.slice(0, IDENTIFIER_MAX_LENGTH).replace(/-+$/, '');
    return identifier === '' ? FALLBACK : identifier;
}

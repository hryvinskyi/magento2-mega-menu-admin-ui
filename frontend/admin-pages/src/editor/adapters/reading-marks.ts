/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The marks that set the parts added to one reading of a menu apart from the parts added to any other.
 *
 * Two people, or one person with a campaign and the regular menu open one after the other, add parts without seeing
 * each other's, so nothing in the menu itself can tell their parts apart: the mark is random, and long enough that no
 * two readings of a shop are given the same one.
 */

/** Thirty-two signs the stored form accepts in an identifier, so each random byte names one of them evenly. */
const SIGNS = 'abcdefghijklmnopqrstuvwxyz234567';

const LENGTH = 10;

export const readingMarks = (source: Pick<Crypto, 'getRandomValues'>) => (): string =>
    Array.from(source.getRandomValues(new Uint8Array(LENGTH)), (byte) => SIGNS.charAt(byte % SIGNS.length)).join('');

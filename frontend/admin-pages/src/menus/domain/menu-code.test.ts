/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The identifier the "New menu" form shows under the name is the one the server will give the menu: the rows are the
 * server's own table for its identifier rule, so the same names give the same identifiers on both sides, and one row
 * more for a letter that the browser would lower-case into the Latin alphabet while the server does not.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { identifierOf } from './menu-code.ts';

describe('the identifier of a name', () => {
    const rows: readonly (readonly [string, string, string])[] = [
        ['letters are lower-cased and a space becomes a dash', 'Main menu', 'main-menu'],
        ['an ampersand and the spaces around it become one dash', 'Trade & B2B', 'trade-b2b'],
        ['a name of nothing but other characters is "menu"', '!!!', 'menu'],
        ['an accented letter is another character', 'Café Crème', 'caf-cr-me'],
        ['dashes at the ends are dropped', '  Sale  ', 'sale'],
        ['a name longer than the column is cut without a trailing dash', `${'a'.repeat(63)} ${'b'.repeat(10)}`, 'a'.repeat(63)],
        ['a letter outside the Latin alphabet is another character, even one whose lower case is Latin', 'Kelvin', 'elvin'],
    ];
    for (const [rule, name, identifier] of rows) {
        it(rule, () => {
            assert.equal(identifierOf(name), identifier);
        });
    }
});

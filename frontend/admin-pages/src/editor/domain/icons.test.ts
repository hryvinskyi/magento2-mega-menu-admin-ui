/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Moving among icons with the keyboard, and where the drawer of icons opens: on the set and the icon a part has now,
 * or on the first set when the icon is one of the menu's own.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { iconAfterKey, openingAt } from './icons.ts';

describe('a key pressed on an icon', () => {
    // Ten icons in rows of four: 0–3, 4–7, 8–9.
    for (const [rule, key, at, to] of [
        ['goes on to the next, over the end of a row', 'ArrowRight', 3, 4],
        ['goes back to the one before', 'ArrowLeft', 4, 3],
        ['stays on the first when there is none before', 'ArrowLeft', 0, null],
        ['goes a row down', 'ArrowDown', 1, 5],
        ['stays when the row below is not long enough', 'ArrowDown', 7, null],
        ['goes a row up', 'ArrowUp', 5, 1],
        ['stays in the top row', 'ArrowUp', 2, null],
        ['goes to the first of all', 'Home', 5, 0],
        ['goes to the last of all', 'End', 5, 9],
        ['is left to the page when it moves nothing', 'a', 5, null],
    ] as const) {
        it(rule, () => assert.equal(iconAfterKey({ count: 10, columns: 4, at }, key), to));
    }
});

describe('where the drawer of icons opens', () => {
    for (const [rule, chosen, opening] of [
        ['on the set the chosen icon is of', { name: 'house', set: 'lines' }, { set: 'lines', name: 'house' }],
        ['on the first set for one of the menu’s own', { name: 'star', set: '' }, { set: 'shapes', name: 'star' }],
        ['on the first set, with no icon, when the chosen one’s set is not offered', { name: 'star', set: 'gone' }, { set: 'shapes', name: null }],
    ] as const) {
        it(rule, () => assert.deepEqual(openingAt(chosen, ['shapes', 'lines']), opening));
    }
});

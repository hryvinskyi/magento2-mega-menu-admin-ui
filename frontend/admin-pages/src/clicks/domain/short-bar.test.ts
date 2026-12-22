/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { it } from 'node:test';
import { bar } from '../fixtures.ts';
import { partOf, shortOfRoom } from './short-bar.ts';

const letters = { width: (text: string) => text.length * 10, missing: new Set<string>() };

it('of the store views whose bar holds the item the one that lacks the most room is named', () => {
    const bars = [
        bar(1, 100, ['bags', 'news']), bar(2, 70, ['bags', 'news']), bar(3, 60, ['bags', 'news']), bar(4, 10, ['bags']),
    ];
    assert.deepEqual(shortOfRoom(bars, 'news', letters), { view: 3, estimated: false });
    assert.equal(shortOfRoom(bars.slice(0, 1), 'news', letters), null);
    assert.equal(shortOfRoom([], 'news', letters), null);
});

it('an item is known by its part of the menu in any bar that holds it', () => {
    assert.deepEqual([partOf([bar(1, 0, ['bags']), bar(2, 0, ['news'])], 'news'), partOf([], 'news')], ['part news', null]);
});

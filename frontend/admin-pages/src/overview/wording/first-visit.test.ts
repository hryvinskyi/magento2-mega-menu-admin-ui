/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { it } from 'node:test';
import { spoken } from '../../test/spoken.ts';
import { introLine, keptLine, sameItemsLine } from './first-visit.ts';

const flat = { name: 'News', children: [] };

it('the example of a panel is the first category that has something to put in one', () => {
    assert.equal(introLine({ categories: [flat, { name: 'Books', children: ['Poetry'] }], leftOut: 0 }, spoken), 'overview.intro.other(2|Books)');
    assert.equal(introLine({ categories: [flat], leftOut: 0 }, spoken), 'overview.introFlat.one(1|News)');
});

it('a shop with an empty catalogue is not promised a menu it does not have', () => {
    assert.equal(introLine({ categories: [], leftOut: 0 }, spoken), 'overview.introNone');
    assert.equal(sameItemsLine({ categories: [], leftOut: 0 }, spoken), 'overview.groupNone');
});

it('a shop with categories out of stock is told what the menu leaves out, not that nothing changes', () => {
    const bar = { categories: [flat, flat], leftOut: 1 };
    assert.equal(introLine(bar, spoken), 'overview.introStock overview.introLeftOut.one(1)');
    assert.equal(sameItemsLine(bar, spoken), 'overview.groupNone');
});

it('“every version is kept” is said only where the shop keeps them all', () => {
    assert.equal(keptLine(0, spoken), 'overview.historyNote');
    assert.equal(keptLine(30, spoken), 'overview.historyLimit.other(30)');
});

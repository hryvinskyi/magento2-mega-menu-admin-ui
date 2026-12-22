/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { it } from 'node:test';
import { spoken } from '../../test/spoken.ts';
import { listed, some } from './words.ts';

it('lists names the way the page’s sentences do, whatever the language of the admin', () => {
    assert.equal(listed(['Bags', 'Belts', 'Hats'], spoken), 'overview.and(Bags, Belts|Hats)');
    assert.equal(listed(['Bags'], spoken), 'Bags');
    assert.equal(listed([], spoken), '');
});

it('names the first four of many and counts the rest', () => {
    assert.deepEqual(some(['A', 'B', 'C', 'D'], spoken), ['A', 'B', 'C', 'D']);
    assert.deepEqual(some(['A', 'B', 'C', 'D', 'E', 'F'], spoken), ['A', 'B', 'C', 'D', 'overview.more.other(2)']);
});

/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The page of the shop an address opens, as it is said under the reference that leads there.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { pageOf } from './linked-naming.ts';

describe('the page an address opens', () => {
    it('is read without the shop\'s own address, keeping what it asks', () => {
        assert.equal(pageOf('https://shop.test/women/bags.html?p=2'), '/women/bags.html?p=2');
    });

    it('is the text itself when it is no address', () => {
        assert.equal(pageOf('bags.html'), 'bags.html');
    });
});

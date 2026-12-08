/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * What a row of the tree and a sentence about it call a part: its title, else what its kind is called, else the
 * kind's own code when the shop describes no such kind.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { editorDescriptions } from '../../test/editor-fixtures.ts';
import type { Part } from '../domain/tree.ts';
import { partName } from './tree-layout.ts';

const descriptions = editorDescriptions();

const part = (kind: string, values: Part['values']): Part => ({ id: 'p', kind, values, children: [], listsChildren: false });

describe('what a part is called', () => {
    it('is its title when it has one', () => {
        assert.equal(partName(descriptions, part('item', { t: { '*': 'Bags' } })), 'Bags');
    });

    it('is what its kind is called when it has none', () => {
        assert.equal(partName(descriptions, part('item', { t: {} })), 'item');
    });

    it('is the code of its kind when the shop describes no such kind', () => {
        assert.equal(partName(descriptions, part('stars', {})), 'stars');
    });
});

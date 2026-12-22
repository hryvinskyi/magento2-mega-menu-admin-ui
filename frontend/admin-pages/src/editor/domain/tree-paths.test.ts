/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The place in the menu a path of the engine names (`kids[1].kids[0].img.file`): the part it walks to, and the field
 * of that part it ends in.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { storedTree, treeOf } from '../../test/editor-fixtures.ts';
import { placeAt } from './tree-paths.ts';

const tree = treeOf(storedTree([
    { id: 'it1', k: 'item', link: { k: 'none' }, sub: 'none' },
    { id: 'it2', k: 'item', link: { k: 'none' }, sub: 'mega', kids: [
        { id: 'colA', k: 'col', w: 12, kids: [{ id: 'b1', k: 'links', t: { '*': 'Help' }, kids: [] }] },
    ] },
]));

const named = (path: string): readonly [string, string | null] | null => {
    const place = placeAt(tree.parts, path);

    return place === null ? null : [place.part.id, place.field];
};

describe('the place a path of the engine names', () => {
    it('is the part its indexes walk to, and the field it ends in, whatever lies inside that field', () => {
        assert.deepEqual(named('kids[1].kids[0].kids[0].t.*'), ['b1', 't']);
    });

    it('is the part alone when the path ends at it', () => {
        assert.deepEqual(named('kids[1].kids[0]'), ['colA', null]);
    });

    it('is nothing for a path that walks past the parts the menu has, or names no part', () => {
        assert.deepEqual([named('kids[2]'), named('kids[0].kids[0]'), named('v')], [null, null, null]);
    });
});

/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * The marks a row carries: whatever each feature's marking says about the part, in the order the markings are
 * handed in, and no more than a row has room for.
 */
import assert from 'node:assert/strict';
import { it } from 'node:test';
import type { Part } from '../domain/tree.ts';
import { MARKS_PER_ROW, marksOf, type PartMarking, type TreeMark } from './tree-marks.ts';

const part: Part = { id: 'p', kind: 'item', values: {}, children: [], listsChildren: false };

const marking = (...icons: readonly string[]): PartMarking => () =>
    icons.map((icon): TreeMark => ({ icon, label: icon, tone: 'accent' }));

it('are every mark of every marking, markings in the order they were handed in', () => {
    assert.deepEqual(marksOf([marking('rule'), marking(), marking('palette', 'translate')], part).map((mark) => mark.icon), [
        'rule',
        'palette',
        'translate',
    ]);
});

it('are no more than a row has room for, the first ones kept', () => {
    const icons = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];

    assert.equal(MARKS_PER_ROW, 8);
    assert.deepEqual(marksOf([marking(...icons.slice(0, 5)), marking(...icons.slice(5))], part).map((mark) => mark.icon), icons.slice(0, 8));
});

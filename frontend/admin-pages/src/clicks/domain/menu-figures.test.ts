/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

import assert from 'node:assert/strict';
import { it } from 'node:test';
import { counted, destination, links, series } from '../fixtures.ts';
import { leadOf, menuFigures } from './menu-figures.ts';
import { report } from './report.ts';

const month = report({
    ...counted, links: [
        { top: 'A', link: 'A', ...series(60, { 0: 50 }) }, { top: 'A', link: 'x', ...series(60, { 0: 8 }) },
        { top: 'A', link: 'y', ...series(60, { 0: 2 }) }, { top: 'B', link: 'tab1', ...series(60, { 0: 4 }) },
    ],
}, [...links, destination('A', 'y', 'Clutches'), destination('C', 'c', 'Never')], 30, 'all');

it('a link is as long as it is used beside the most used one of its own submenu; a bar item has no length', () => {
    const drawn = new Map(menuFigures(month.links).map(({ top, link, clicks, share }) => [top + ' ' + link, [clicks, share]]));
    assert.deepEqual(['A A', 'A x', 'A y', 'B tab1', 'B tab2', 'C c'].map(key => drawn.get(key)),
        [[50, null], [8, 1], [2, 0.25], [4, 1], [0, 0], [0, 0]]);
});

it('a submenu is led by its most used link, and by none while nobody clicked in it', () => {
    assert.deepEqual(['A', 'B', 'C'].map(item => leadOf(month.links, item)?.link), ['x', 'tab1', undefined]);
});

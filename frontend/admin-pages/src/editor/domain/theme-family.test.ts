/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * Where a theme family's header may switch from the drawer to the bar: the family's breakpoints from 768 to 1280 px,
 * and its own switch point always among them, since that is what a menu that chooses nothing uses.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { barBreakpoints, type ThemeFamily } from './theme-family.ts';

const family = (barFrom: string): ThemeFamily => ({
    code: 'standard',
    label: 'Luma-based',
    breakpoints: [
        { name: 's', width: 640 },
        { name: 'm', width: 768 },
        { name: 'xl', width: 1280 },
        { name: 'xxl', width: 1440 },
    ],
    barFrom,
    colours: { ink: '#333333', bar: '#ffffff', panel: '#ffffff', soft: '#6d6d6d', accent: '#c4281c' },
});

describe('the screens a bar may start from', () => {
    it('are the family’s breakpoints from 768 to 1280 px, both ends included', () => {
        assert.deepEqual(barBreakpoints(family('m')).map((point) => point.name), ['m', 'xl']);
    });

    it('hold the family’s own switch point even when it lies outside that range', () => {
        assert.deepEqual(barBreakpoints(family('s')).map((point) => point.name), ['s', 'm', 'xl']);
    });
});

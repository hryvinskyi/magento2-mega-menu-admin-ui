/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * How a storefront render drawn at a screen's width is scaled down to the stage that holds it, and which screen's
 * width the storefront is drawn at while no screen has been picked.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DEFAULT_DESIGN, type MenuDesign } from './menu-design.ts';
import { fitFrame, inspectorScreens, previewWidth, type FrameFit } from './preview-frame.ts';
import { panelGrid } from './column-widths.ts';
import { treeOf } from '../../test/editor-fixtures.ts';
import type { ThemedStore, ThemeFamily } from './theme-family.ts';

describe('how a render is fitted to the stage', () => {
    const fits: readonly (readonly [string, number, FrameFit])[] = [
        [
            'a narrow stage scales the whole screen without changing the viewport height',
            826,
            { scale: 826 / 1024, frameHeight: 640, left: 0, percent: 81 },
        ],
        ['a stage exactly as wide as the render shows it at its own size', 1024, { scale: 1, frameHeight: 640, left: 0, percent: 100 }],
        ['a stage wider than the render never scales it up, and stands it in the middle', 1100, { scale: 1, frameHeight: 640, left: 38, percent: 100 }],
        ['a stage with no width yet shows nothing rather than a render of an endless height', 0, { scale: 0, frameHeight: 640, left: 0, percent: 0 }],
    ];

    for (const [what, stage, fit] of fits) {
        it(what, () => {
            assert.deepEqual(fitFrame(stage, 1024, 640), fit);
        });
    }
});

const colours = { ink: '#333333', bar: '#ffffff', panel: '#ffffff', soft: '#6d6d6d', accent: '#c4281c' };

const LUMA: ThemeFamily = {
    code: 'standard',
    label: 'Luma-based',
    breakpoints: [
        { name: 'xs', width: 480 },
        { name: 's', width: 640 },
        { name: 'm', width: 768 },
        { name: 'l', width: 1024 },
        { name: 'xl', width: 1440 },
    ],
    barFrom: 'm',
    colours,
};

/** A family whose widest breakpoint is narrower than a small desktop. */
const NARROW: ThemeFamily = {
    code: 'narrow',
    label: 'Narrow',
    breakpoints: [{ name: 's', width: 640 }, { name: 'm', width: 768 }, { name: 'l', width: 900 }],
    barFrom: 's',
    colours,
};

const NO_CHOICE: MenuDesign = DEFAULT_DESIGN;

const STORES: readonly ThemedStore[] = [
    { id: 1, family: 'standard' },
    { id: 2, family: 'narrow' },
    { id: 3, family: null },
    { id: 4, family: 'standard', breakpoints: [{ name: 'm', width: 900 }, { name: 'l', width: 1100 }] },
];

it('keeps widths set below a later bar start in the first visible panel total', () => {
    const screens = inspectorScreens([LUMA], STORES, 1, { ...DEFAULT_DESIGN, from: { standard: 'l' } });
    assert.ok(screens);
    const { parts } = treeOf({ v: 1, kids: [
        { id: 'a', k: 'col', w: 12, bw: { standard: { s: 3, m: 5, xl: 2 } } },
        { id: 'b', k: 'col', w: 7 },
    ] });
    assert.deepEqual(screens.bars.map(one => one.name), ['l', 'xl']);
    assert.deepEqual(panelGrid(parts, screens), {
        bar: 'l', shown: [{ id: 'a', width: 5 }, { id: 'b', width: 7 }], hidden: 0, used: 12,
    });
});

describe('the width the storefront is drawn at while no screen is picked', () => {
    const widths: readonly (readonly [string, readonly ThemeFamily[], number, MenuDesign, number])[] = [
        [
            'the first width the menu is a bar at that is a desktop’s, in the family of the store view previewed',
            [LUMA, NARROW],
            1,
            NO_CHOICE,
            1024,
        ],
        [
            'the widest the menu is a bar at, when the family has no desktop width',
            [LUMA, NARROW],
            2,
            NO_CHOICE,
            900,
        ],
        [
            'from where the Design makes the menu a bar, not where the family’s own header does',
            [LUMA],
            1,
            { ...NO_CHOICE, from: { standard: 'xl' } },
            1440,
        ],
        ['the width the store view’s own theme gives that screen', [LUMA, NARROW], 4, NO_CHOICE, 1100],
        ['the shop’s first family’s, for a store view whose theme is of none', [NARROW, LUMA], 3, NO_CHOICE, 900],
        ['a desktop’s, in a shop that registers no family at all', [], 1, NO_CHOICE, 1280],
    ];

    for (const [what, families, storeId, design, width] of widths) {
        it(`is ${what}`, () => {
            assert.equal(previewWidth(families, STORES, storeId, design), width);
        });
    }
});

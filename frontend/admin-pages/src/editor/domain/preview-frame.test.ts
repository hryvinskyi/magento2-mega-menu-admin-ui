/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * How a storefront render drawn at a fixed width is scaled down to the column that holds it, and how tall the box
 * that holds the scaled render is.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { fitFrame, type FrameFit, type RenderSize } from './preview-frame.ts';

const RENDER: RenderSize = { width: 1280, height: 720 };

describe('how a render is fitted to its column', () => {
    const fits: readonly (readonly [string, number, FrameFit])[] = [
        ['a column narrower than the render is scaled down to its width, and its box takes the scaled height', 640, { scale: 0.5, boxHeight: 360 }],
        ['a column exactly as wide as the render shows it at its own size', 1280, { scale: 1, boxHeight: 720 }],
        ['a column wider than the render never scales it up', 2576, { scale: 1, boxHeight: 720 }],
        ['a box is never shorter than the scaled render, so the last row of pixels is not cut off', 1000, { scale: 0.78125, boxHeight: 563 }],
        ['a column with no width yet shows nothing rather than a render scaled by a negative or missing number', 0, { scale: 0, boxHeight: 0 }],
    ];

    for (const [what, column, fit] of fits) {
        it(what, () => {
            assert.deepEqual(fitFrame(column, RENDER), fit);
        });
    }
});

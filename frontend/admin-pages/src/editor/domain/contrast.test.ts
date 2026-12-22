/**
 * Copyright (c) 2026. Volodymyr Hryvinskyi. All rights reserved.
 * Author: Volodymyr Hryvinskyi <volodymyr@hryvinskyi.com>
 * GitHub: https://github.com/hryvinskyi
 */

/**
 * How readable a colour is on another: the WCAG ratio of their relative luminances, and the 4.5 : 1 that text of a
 * menu's size needs. The reference rows are the ones the storefront's own check is held to, so the two cannot drift
 * apart unseen.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { contrastRatio, readable } from './contrast.ts';

describe('the contrast of a colour on a background', () => {
    it('is about 5.8 : 1 for the theme’s rust on the warm bar', () => {
        const ratio = contrastRatio('#a13a1c', '#f3eee6');

        assert.ok(Math.abs(ratio - 5.8) < 0.05, String(ratio));
    });

    it('is about 2.35 : 1 for apricot on the same bar', () => {
        const ratio = contrastRatio('#d98a5a', '#f3eee6');

        assert.ok(Math.abs(ratio - 2.35) < 0.005, String(ratio));
    });

    it('is the same whichever of the two is the text', () => {
        assert.equal(contrastRatio('#f3eee6', '#a13a1c'), contrastRatio('#a13a1c', '#f3eee6'));
    });
});

describe('text of a menu’s size', () => {
    it('is readable from 4.5 : 1 on', () => {
        assert.equal(readable(4.5), true);
    });

    it('is not readable just below 4.5 : 1', () => {
        assert.equal(readable(4.49), false);
    });
});
